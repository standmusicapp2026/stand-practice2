// StandLan.swift
// Play together and Send nearby over the same Wi-Fi, the same on iPad, iPhone and Android
// (android/app/src/main/java/app/stand/android/StandLan.kt is its twin; js/peermux.js joins it to
// MultipeerConnectivity, which stays the way between iPads and iPhones). The page sees the words it
// always had (StandTogether.swift / StandNearbyShare.swift), from "standLanTogether" and "standLanNear".
// A device seen both ways has the same tag both ways, so the page shows it once and uses Apple's way.
//
// Found with Bonjour: _stand-lanplay._tcp (Play together) and _stand-lanshare._tcp (Send nearby); the
// service's name "Stand-<tag>", its TXT t (tag), n (name), k (kind), v (1).
// On the wire, a plain TCP connection: frames of a 4-byte length (big-endian), one byte kind, then:
//   'H' {v, t, n, k} hello      'I' {..} an invitation / an offer   'A' {yes} the answer
//   'D' text (a word for the page)                                  'P' still here  'X' goodbye
//   'B' {id, name, size} a file begins   'C' its bytes   'E' {id} it ends   'K' {id, ok, error} it arrived
// Only devices whose person said yes exchange anything; nothing goes through the internet.
// Everything here runs on the main queue.

import Foundation
import Network
import WebKit
import UIKit

final class LanConn {
    let conn: NWConnection
    var tag = "", name = "", kind = ""
    private(set) var closed = false
    var heard = CACurrentMediaTime()
    var onFrame: ((LanConn, UInt8, Data) -> Void)?
    var onClosed: ((LanConn) -> Void)?
    private var buf = Data(), off = 0
    // a file coming in, written as it comes
    var inId = "", inName = "", inSize: Int64 = 0, inGot: Int64 = 0, inURL: URL?, inHandle: FileHandle?, inLast = -1.0
    var onChunk: ((LanConn) -> Void)?
    private(set) var pending = 0

    init(_ c: NWConnection) { conn = c }
    static func params() -> NWParameters {
        let tcp = NWProtocolTCP.Options()
        tcp.noDelay = true; tcp.enableKeepalive = true; tcp.keepaliveIdle = 2; tcp.keepaliveInterval = 1; tcp.keepaliveCount = 4
        tcp.connectionTimeout = 6
        let p = NWParameters(tls: nil, tcp: tcp)
        p.includePeerToPeer = false
        return p
    }
    func start(ready: (() -> Void)? = nil) {
        conn.stateUpdateHandler = { [weak self] st in
            guard let self = self, !self.closed else { return }
            switch st {
            case .ready: ready?(); self.receive()
            case .failed, .cancelled: self.close()
            case .waiting: self.close()
            default: break
            }
        }
        conn.start(queue: .main)
    }
    private func receive() {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 1 << 20) { [weak self] data, _, complete, error in
            guard let self = self, !self.closed else { return }
            if let d = data, !d.isEmpty { self.heard = CACurrentMediaTime(); self.buf.append(d); self.parse(); if self.closed { return } }
            if complete || error != nil { self.close(); return }
            self.receive()
        }
    }
    private func parse() {
        while !closed {
            let avail = buf.count - off
            if avail < 4 { break }
            let s = buf.startIndex + off
            let len = Int(buf[s]) << 24 | Int(buf[s + 1]) << 16 | Int(buf[s + 2]) << 8 | Int(buf[s + 3])
            if len < 1 || len > 8 * 1024 * 1024 { close(); return }
            if avail < 4 + len { break }
            let k = buf[s + 4]
            let body = buf.subdata(in: (s + 5)..<(s + 4 + len))
            off += 4 + len
            if k == UInt8(ascii: "C") { chunkIn(body) } else { onFrame?(self, k, body) }
        }
        if closed { return }
        if off >= buf.count { buf = Data(); off = 0 }
        else if off > (1 << 20) { buf = buf.subdata(in: (buf.startIndex + off)..<buf.endIndex); off = 0 }
    }
    private func chunkIn(_ d: Data) {
        guard let h = inHandle else { return }
        do { try h.write(contentsOf: d) } catch { close(); return }
        inGot += Int64(d.count)
        onChunk?(self)
    }
    func send(_ kind: Character, _ payload: Data = Data(), done: (() -> Void)? = nil) {
        guard !closed else { return }
        var n = UInt32(payload.count + 1).bigEndian
        var f = Data(bytes: &n, count: 4); f.append(kind.asciiValue ?? 0); f.append(payload)
        pending += f.count
        let count = f.count
        conn.send(content: f, completion: .contentProcessed { [weak self] err in
            guard let self = self else { return }
            self.pending -= count
            if err != nil { self.close(); return }
            done?()
        })
    }
    func json(_ kind: Character, _ o: [String: Any]) { if let d = try? JSONSerialization.data(withJSONObject: o) { send(kind, d) } }
    func close() {
        if closed { return }
        send("X")
        closed = true
        conn.stateUpdateHandler = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { [conn] in conn.cancel() }
        try? inHandle?.close(); if let u = inURL { try? FileManager.default.removeItem(at: u) }; inHandle = nil; inURL = nil
        let cb = onClosed; onClosed = nil; onFrame = nil; onChunk = nil
        cb?(self)
    }
}

final class StandLan: NSObject, WKScriptMessageHandler {
    static let play = StandLan(svc: "play")
    static let share = StandLan(svc: "share")
    private let svc: String
    private var type: String { svc == "play" ? "_stand-lanplay._tcp" : "_stand-lanshare._tcp" }
    private var handlerName: String { svc == "play" ? "standLanTogether" : "standLanNear" }
    private weak var webView: WKWebView?
    private var installed = false
    private let kind = UIDevice.current.userInterfaceIdiom == .phone ? "iPhone" : "iPad"
    // (the same tag as Apple's way: a device seen both ways is one device)
    private var tag: String { svc == "play" ? StandTogether.shared.tag : StandNearbyShare.shared.tag }
    private var name = "Stand"
    private var visible = false, looking = false, active = true, started = false
    private var listener: NWListener?
    private var listenerName = ""
    private var browser: NWBrowser?
    private var found = [String: (ep: NWEndpoint, name: String, kind: String)]()

    private init(svc: String) { self.svc = svc }

    func install(on webView: WKWebView) {
        self.webView = webView
        let ucc = webView.configuration.userContentController
        ucc.removeScriptMessageHandler(forName: handlerName)
        ucc.add(LanWeakHandler(self), name: handlerName)
        let caps = "window.standCaps = Object.assign(window.standCaps || {}, { lan: 1 });"
        ucc.addUserScript(WKUserScript(source: caps, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        webView.evaluateJavaScript(caps, completionHandler: nil)
        guard !installed else { return }
        installed = true
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(appActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(appLeaving), name: UIApplication.willResignActiveNotification, object: nil)
        Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in self?.tick() }
    }
    private func js(_ type: String, _ data: [String: Any] = [:]) {
        guard let d = try? JSONSerialization.data(withJSONObject: data), let s = String(data: d, encoding: .utf8),
              let t = (try? JSONSerialization.data(withJSONObject: [type])).flatMap({ String(data: $0, encoding: .utf8) }) else { return }
        let fn = handlerName
        DispatchQueue.main.async { [weak self] in self?.webView?.evaluateJavaScript("window.\(fn) && window.\(fn)(\(t)[0], \(s))", completionHandler: nil) }
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let body = message.body as? [String: Any] ?? [:]
        DispatchQueue.main.async { self.handle(body["op"] as? String ?? "", body) }
    }
    private func handle(_ op: String, _ b: [String: Any]) {
        switch op {
        case "start":
            let n = ((b["name"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            name = String((n.isEmpty ? "Stand " + kind : n).prefix(40)); visible = (b["visible"] as? Bool) ?? true; started = true; refresh()
        case "look":
            looking = (b["on"] as? Bool) ?? false; if !looking { found.removeAll() }; refresh(); report()
        default: if svc == "play" { playOp(op, b) } else { shareOp(op, b) }
        }
    }
    @objc private func appActive() { active = true; refresh() }
    @objc private func appLeaving() { active = false; refresh() }

    // MARK: - being seen, and looking
    private func refresh() {
        let adv = started && visible && active
        if adv && (listener == nil || listenerName != name) { advertise() } else if !adv { listener?.cancel(); listener = nil }
        let look = looking && active
        if look && browser == nil { browse() } else if !look { browser?.cancel(); browser = nil }
    }
    private func advertise() {
        listener?.cancel(); listener = nil
        guard let l = try? NWListener(using: LanConn.params()) else { return }
        var txt = NWTXTRecord(); txt["t"] = tag; txt["n"] = String(name.prefix(40)); txt["k"] = kind; txt["v"] = "1"
        l.service = NWListener.Service(name: "Stand-" + tag, type: type, domain: nil, txtRecord: txt)
        l.newConnectionHandler = { [weak self] c in self?.accepted(c) }
        l.stateUpdateHandler = { [weak self, weak l] st in if case .failed = st { if self?.listener === l { self?.listener = nil } } }
        l.start(queue: .main)
        listener = l; listenerName = name
    }
    private func browse() {
        let b = NWBrowser(for: .bonjourWithTXTRecord(type: type, domain: nil), using: NWParameters())
        b.browseResultsChangedHandler = { [weak self] results, _ in
            guard let self = self else { return }
            var now = [String: (ep: NWEndpoint, name: String, kind: String)]()
            for r in results {
                guard case let .service(sname, _, _, _) = r.endpoint, sname.hasPrefix("Stand-") else { continue }
                var t = String(sname.dropFirst(6)), n = "Stand", k = "iPad"
                if case let .bonjour(txt) = r.metadata { t = txt["t"] ?? t; n = txt["n"] ?? n; k = txt["k"] ?? k }
                if t == self.tag { continue }
                now[t] = (r.endpoint, n, k)
            }
            self.found = now; self.report()
        }
        b.start(queue: .main)
        browser = b
    }
    private func report() {
        let list = found.map { ["id": $0.key, "name": $0.value.name, "kind": $0.value.kind] }.sorted { ($0["name"] ?? "") < ($1["name"] ?? "") }
        js("peers", ["list": list])
    }

    // MARK: - connections
    private func hello() -> [String: Any] { ["v": 1, "t": tag, "n": name, "k": kind] }
    private func dial(_ t: String, _ ready: @escaping (LanConn?) -> Void) {
        guard let f = found[t] else { ready(nil); return }
        let c = LanConn(NWConnection(to: f.ep, using: LanConn.params()))
        c.tag = t; c.name = f.name; c.kind = f.kind
        var done = false
        c.onClosed = { _ in if !done { done = true; ready(nil) } }
        c.start { [weak self] in guard let self = self, !done else { return }; done = true; c.onClosed = nil; c.json("H", self.hello()); ready(c) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { if !done { done = true; c.onClosed = nil; c.close(); ready(nil) } }
    }
    private func accepted(_ nc: NWConnection) {
        let c = LanConn(nc)
        wire(c)
        c.start { [weak self] in guard let self = self else { return }; c.json("H", self.hello()) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { if !c.closed && c.tag.isEmpty { c.close() } }
    }
    private func wire(_ c: LanConn) {
        c.onFrame = { [weak self] cc, k, p in self?.incoming(cc, k, p) }
        c.onClosed = { [weak self] cc in self?.closedIn(cc) }
        c.onChunk = { [weak self] cc in self?.chunkProgress(cc) }
    }
    private func obj(_ p: Data) -> [String: Any] { ((try? JSONSerialization.jsonObject(with: p)) as? [String: Any]) ?? [:] }
    private var allConns: [LanConn] {
        var a = Array(playConns.values) + Array(asking.values)
        for c in [pending, target, from] { if let c = c { a.append(c) } }
        var seen = Set<ObjectIdentifier>(); return a.filter { !$0.closed && seen.insert(ObjectIdentifier($0)).inserted }
    }
    private func tick() {
        let now = CACurrentMediaTime()
        for c in allConns { if now - c.heard > 10 { c.close() } else { c.send("P") } }
    }

    // MARK: - files going out (pieces of 256 KB; the next when the last has gone)
    private var outFiles = [String: (url: URL, handle: FileHandle, name: String, to: [String])]()
    private final class Sending { let id: String; let url: URL; let temp: Bool; var left: Int; var err: String?; init(_ id: String, _ url: URL, _ temp: Bool, _ n: Int) { self.id = id; self.url = url; self.temp = temp; left = n } }
    private var waitingK = [String: [(LanConn, Sending)]]()
    private func fileBegin(_ b: [String: Any]) {
        guard let id = b["id"] as? String else { return }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("lan-out-" + id.filter { $0.isLetter || $0.isNumber })
        FileManager.default.createFile(atPath: url.path, contents: nil)
        guard let h = try? FileHandle(forWritingTo: url) else { js("sent", ["id": id, "error": "Could not prepare the file."]); return }
        outFiles[id] = (url, h, (b["name"] as? String) ?? id, (b["to"] as? [String]) ?? [])
    }
    private func fileChunk(_ b: [String: Any]) {
        guard let id = b["id"] as? String, let f = outFiles[id], let s = b["data"] as? String, let d = Data(base64Encoded: s) else { return }
        do { try f.handle.write(contentsOf: d) } catch {
            try? f.handle.close(); try? FileManager.default.removeItem(at: f.url); outFiles.removeValue(forKey: id)
            js("sent", ["id": id, "error": "There is not enough space on this device."]); return
        }
        js("chunk", ["id": id])
    }
    private func sendFile(id: String, url: URL, name: String, to: [LanConn], temp: Bool) {
        guard !to.isEmpty else { if temp { try? FileManager.default.removeItem(at: url) }; js("sent", ["id": id, "error": "The other device is no longer connected."]); return }
        let s = Sending(id, url, temp, to.count)
        let size = Int64(((try? FileManager.default.attributesOfItem(atPath: url.path))?[.size] as? NSNumber)?.int64Value ?? 0)
        for c in to {
            waitingK[id, default: []].append((c, s))
            guard let h = try? FileHandle(forReadingFrom: url) else { s.left -= 1; s.err = "The file could not be read."; continue }
            c.json("B", ["id": id, "name": name, "size": size])
            var sent: Int64 = 0, last = -1.0
            func pump() {
                guard !c.closed else { try? h.close(); return }
                while c.pending < 2 * 1024 * 1024 {
                    let d = (try? h.read(upToCount: 256 * 1024)) ?? Data()
                    if d.isEmpty { try? h.close(); c.json("E", ["id": id]); return }
                    sent += Int64(d.count)
                    c.send("C", d) { pump() }
                    let f = size > 0 ? Double(sent) / Double(size) : 1
                    if f - last >= 0.02 || f >= 1 { last = f; js("progress", ["id": id, "to": c.tag, "f": f, "dir": "out"]) }
                    if c.pending >= 2 * 1024 * 1024 { return }
                }
            }
            pump()
        }
        if s.left == 0 { finish(s) }
    }
    private func gotK(_ c: LanConn, _ o: [String: Any]) {
        guard let id = o["id"] as? String, var list = waitingK[id], let i = list.firstIndex(where: { $0.0 === c }) else { return }
        let s = list.remove(at: i).1; waitingK[id] = list
        if (o["ok"] as? Bool) == false && s.err == nil { s.err = (o["error"] as? String) ?? "failed" }
        s.left -= 1; if s.left == 0 { finish(s) }
    }
    private func dropWaits(_ c: LanConn) {
        for (id, list) in waitingK {
            let mine = list.filter { $0.0 === c }; if mine.isEmpty { continue }
            waitingK[id] = list.filter { $0.0 !== c }
            for (_, s) in mine { if s.err == nil { s.err = "The connection was lost." }; s.left -= 1; if s.left == 0 { finish(s) } }
        }
    }
    private func finish(_ s: Sending) {
        waitingK.removeValue(forKey: s.id); if s.temp { try? FileManager.default.removeItem(at: s.url) }
        var r: [String: Any] = ["id": s.id]; if let e = s.err { r["error"] = e }; js("sent", r)
    }

    // MARK: - Play together
    private var playConns = [String: LanConn]()
    private var joinedTo: String?
    private var asking = [String: LanConn]()
    private var pending: LanConn?
    private var pendingTimer: Timer?
    private func playOp(_ op: String, _ b: [String: Any]) {
        switch op {
        case "invite":
            guard let t = b["to"] as? String else { return }
            if let c = playConns[t] { js("joined", ["id": t, "name": c.name]); return }
            guard found[t] != nil else { js("invited", ["to": t, "ok": false, "why": "gone"]); return }
            var ctx = (b["ctx"] as? [String: Any]) ?? [:]; ctx["n"] = name; ctx["k"] = kind; ctx["t"] = tag
            dial(t) { [weak self] c in
                guard let self = self else { return }
                guard let c = c else { self.js("invited", ["to": t, "ok": false, "why": "noconnect"]); return }
                self.wire(c); self.asking[t] = c; c.json("I", ctx)
                DispatchQueue.main.asyncAfter(deadline: .now() + 45) { [weak self] in
                    guard let self = self, self.asking[t] === c else { return }
                    self.asking.removeValue(forKey: t); c.onClosed = nil; c.close(); self.js("invited", ["to": t, "ok": false, "why": "noanswer"])
                }
            }
        case "answer":
            guard let c = pending else { return }
            pending = nil; pendingTimer?.invalidate()
            let yes = (b["yes"] as? Bool) ?? false
            c.json("A", ["yes": yes])
            if !yes { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { c.close() }; return }
            if let old = playConns[c.tag], old !== c { old.onClosed = nil; old.close() }
            playConns[c.tag] = c; joinedTo = c.tag
            js("joined", ["id": c.tag, "name": c.name])
        case "send":
            guard let s = b["data"] as? String, let d = s.data(using: .utf8), d.count < 60 * 1024 else { return }
            let to: [LanConn]
            if let one = b["to"] as? String { to = playConns[one].map { [$0] } ?? [] }
            else if let h = joinedTo, let c = playConns[h] { to = [c] }
            else { to = Array(playConns.values) }
            for c in to { c.send("D", d) }
        case "fileBegin": fileBegin(b)
        case "fileChunk": fileChunk(b)
        case "fileEnd":
            guard let id = b["id"] as? String, let f = outFiles.removeValue(forKey: id) else { return }
            try? f.handle.close()
            let all: [LanConn] = { if let h = joinedTo, let c = playConns[h] { return [c] }; return Array(playConns.values) }()
            sendFile(id: id, url: f.url, name: f.name, to: f.to.isEmpty ? all : f.to.compactMap { playConns[$0] }, temp: true)
        case "leave":
            for c in Array(playConns.values) + Array(asking.values) { c.onClosed = nil; c.close() }
            playConns.removeAll(); asking.removeAll(); joinedTo = nil
        case "drop":
            if let t = b["id"] as? String, let c = playConns.removeValue(forKey: t) { c.onClosed = nil; c.close(); if joinedTo == t { joinedTo = nil } }
        default: break
        }
    }

    // MARK: - Send nearby
    private var target: LanConn?, targetUp = false
    private var from: LanConn?, fromUp = false
    private var allowed: Int64 = 0, gotBytes: Int64 = 0
    private func shareOp(_ op: String, _ b: [String: Any]) {
        switch op {
        case "offer":
            guard let t = b["to"] as? String, found[t] != nil else { js("offer", ["ok": false, "why": "gone"]); return }
            var ctx = (b["ctx"] as? [String: Any]) ?? [:]; ctx["n"] = name; ctx["k"] = kind
            guard let data = try? JSONSerialization.data(withJSONObject: ctx), data.count < 4000 else { js("offer", ["ok": false, "why": "big"]); return }
            if let old = target { old.onClosed = nil; old.close() }
            target = nil; targetUp = false
            dial(t) { [weak self] c in
                guard let self = self else { return }
                guard let c = c else { self.js("offer", ["ok": false, "why": "noconnect"]); return }
                self.wire(c); self.target = c; c.send("I", data)
                DispatchQueue.main.asyncAfter(deadline: .now() + 62) { [weak self] in
                    guard let self = self, self.target === c, !self.targetUp else { return }
                    self.target = nil; c.onClosed = nil; c.close(); self.js("offer", ["ok": false, "why": "noanswer"])
                }
            }
        case "answer":
            guard let c = pending else { return }
            pending = nil; pendingTimer?.invalidate()
            let yes = (b["yes"] as? Bool) ?? false
            c.json("A", ["yes": yes])
            if !yes { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { c.close() }; return }
            from = c; fromUp = true; allowed = ((b["bytes"] as? NSNumber)?.int64Value ?? 0) + 64 * 1024 * 1024; gotBytes = 0
            js("connected", [:])
        case "fileBegin": fileBegin(b)
        case "fileChunk": fileChunk(b)
        case "fileEnd":
            guard let id = b["id"] as? String, let f = outFiles.removeValue(forKey: id) else { return }
            try? f.handle.close()
            sendFile(id: id, url: f.url, name: f.name, to: [target].compactMap { $0 }.filter { targetUp && !$0.closed }, temp: true)
        case "sendPath":
            // a video kept by the app (/__media/…): sent from where it is, never copied first
            guard let id = b["id"] as? String, let p = b["path"] as? String, p.hasPrefix("/__media/") else { return }
            let f = mediaDir.appendingPathComponent(String(p.dropFirst("/__media/".count))).standardizedFileURL
            guard f.path.hasPrefix(mediaDir.standardizedFileURL.path), FileManager.default.fileExists(atPath: f.path) else { js("sent", ["id": id, "error": "The video is no longer here."]); return }
            sendFile(id: id, url: f, name: (b["name"] as? String) ?? id, to: [target].compactMap { $0 }.filter { targetUp && !$0.closed }, temp: false)
        case "say":
            guard let s = b["data"] as? String, let d = s.data(using: .utf8) else { return }
            let c = (b["to"] as? String) == "from" ? from : target
            if let c = c, !c.closed { c.send("D", d) }
        case "end":
            for c in [target, from].compactMap({ $0 }) { c.onClosed = nil; c.close() }
            target = nil; from = nil; targetUp = false; fromUp = false
            for (_, f) in outFiles { try? f.handle.close(); try? FileManager.default.removeItem(at: f.url) }
            outFiles.removeAll()
        default: break
        }
    }

    // MARK: - what comes in
    private func incoming(_ c: LanConn, _ k: UInt8, _ p: Data) {
        switch Character(UnicodeScalar(k)) {
        case "H":
            let o = obj(p)
            c.tag = String(((o["t"] as? String) ?? "").prefix(20)); c.name = String(((o["n"] as? String) ?? "").prefix(40)); c.kind = String(((o["k"] as? String) ?? "iPad").prefix(20))
        case "P": break
        case "X": c.close()
        case "I":
            // one at a time; never while sending or receiving
            if c.tag.isEmpty || pending != nil || (svc == "share" && (from != nil || target != nil)) {
                c.json("A", ["yes": false]); DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { c.close() }; return
            }
            var o = obj(p)
            pending = c
            o["n"] = String(((o["n"] as? String) ?? c.name).prefix(40))
            if svc == "play" { o["from"] = c.tag }
            js("invite", o)
            pendingTimer?.invalidate()
            pendingTimer = Timer.scheduledTimer(withTimeInterval: svc == "play" ? 38 : 55, repeats: false) { [weak self] _ in
                guard let self = self, self.pending === c else { return }
                self.pending = nil; c.json("A", ["yes": false]); c.close(); self.js("inviteGone", [:])
            }
        case "A":
            let yes = (obj(p)["yes"] as? Bool) ?? false
            if svc == "play" {
                let t = c.tag; guard asking[t] === c else { return }
                asking.removeValue(forKey: t)
                if yes { if let old = playConns[t], old !== c { old.onClosed = nil; old.close() }; playConns[t] = c; js("joined", ["id": t, "name": c.name]) }
                else { c.onClosed = nil; c.close(); js("invited", ["to": t, "ok": false, "why": "declined"]) }
            } else if c === target {
                if yes { targetUp = true; js("offer", ["ok": true]) }
                else { target = nil; c.onClosed = nil; c.close(); js("offer", ["ok": false, "why": "noanswer"]) }
            }
        case "D":
            guard p.count < 64 * 1024, let s = String(data: p, encoding: .utf8) else { return }
            if svc == "play" { if playConns[c.tag] === c { js("said", ["from": c.tag, "data": s]) } }
            else if c === from || c === target { js("said", ["data": s, "dir": c === from ? "in" : "out"]) }
        case "B":
            let o = obj(p), id = (o["id"] as? String) ?? ""
            let mine = svc == "play" ? playConns[c.tag] === c : c === from
            let size = (o["size"] as? NSNumber)?.int64Value ?? 0
            guard mine, svc == "play" || size <= allowed - gotBytes else { c.json("K", ["id": id, "ok": false, "error": "more than was said"]); return }
            let nm = (o["name"] as? String) ?? "file"
            let ext: String = {
                if svc == "play" { return "standplay" }
                let e = ((((try? JSONSerialization.jsonObject(with: Data(nm.utf8))) as? [String: Any])?["ext"] as? String) ?? "bin").filter { $0.isLetter || $0.isNumber }
                return e.isEmpty ? "bin" : String(e.prefix(8))
            }()
            let url = incomingDir.appendingPathComponent((svc == "play" ? "play-" : "near-") + UUID().uuidString + "." + ext)
            FileManager.default.createFile(atPath: url.path, contents: nil)
            c.inId = id; c.inName = nm; c.inSize = size; c.inGot = 0; c.inURL = url; c.inLast = -1
            c.inHandle = try? FileHandle(forWritingTo: url)
        case "E":
            let ok = c.inHandle != nil && c.inURL != nil && c.inGot == c.inSize
            try? c.inHandle?.close(); c.inHandle = nil
            let url = c.inURL; c.inURL = nil
            c.json("K", ["id": c.inId, "ok": ok])
            if ok, let u = url { arrived(c, c.inName, u, c.inSize) }
            else { if let u = url { try? FileManager.default.removeItem(at: u) }; failed(c, c.inName) }
        case "K": gotK(c, obj(p))
        default: break
        }
    }
    private func chunkProgress(_ c: LanConn) {
        guard c.inSize > 0 else { return }
        let f = Double(c.inGot) / Double(c.inSize)
        guard f - c.inLast >= 0.02 || c.inGot == c.inSize else { return }
        c.inLast = f
        if svc == "play" { js("progress", ["name": c.inName, "from": c.tag, "f": f, "dir": "in"]) }
        else { js("progress", ["name": c.inName, "f": f, "dir": "in", "done": c.inGot, "of": c.inSize]) }
    }
    private func arrived(_ c: LanConn, _ nm: String, _ u: URL, _ size: Int64) {
        let path = "/__incoming/" + u.lastPathComponent
        if svc == "play" { js("file", ["name": nm, "from": c.tag, "path": path]); return }
        gotBytes += size
        if gotBytes > allowed { try? FileManager.default.removeItem(at: u); js("file", ["name": nm, "error": "more than was said"]); c.close(); return }
        js("file", ["name": nm, "path": path, "size": size])
    }
    private func failed(_ c: LanConn, _ nm: String) {
        if svc == "play" { js("file", ["name": nm, "from": c.tag, "error": "failed"]) } else { js("file", ["name": nm, "error": "failed"]) }
    }
    private func closedIn(_ c: LanConn) {
        dropWaits(c)
        if pending === c { pending = nil; pendingTimer?.invalidate(); js("inviteGone", [:]) }
        if svc == "play" {
            let t = c.tag
            if asking[t] === c { asking.removeValue(forKey: t); js("invited", ["to": t, "ok": false, "why": "noconnect"]) }
            if playConns[t] === c { playConns.removeValue(forKey: t); if joinedTo == t { joinedTo = nil }; js("left", ["id": t]) }
        } else {
            if c === target { let up = targetUp; target = nil; targetUp = false; if up { js("gone", ["dir": "out"]) } else { js("offer", ["ok": false, "why": "noconnect"]) } }
            if c === from { from = nil; if fromUp { js("gone", ["dir": "in"]) }; fromUp = false }
        }
    }
}

private final class LanWeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}
