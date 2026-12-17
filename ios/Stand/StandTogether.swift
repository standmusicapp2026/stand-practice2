// StandTogether.swift
// Playing together: iPads near each other open the same score (or each their own part) and see each
// other's markings as they are written, and the pages turn together. Its own MultipeerConnectivity
// service ("stand-play"), apart from Send nearby (StandNearbyShare.swift) and the link between your
// own devices (StandNativeExtras.swift), which it never touches.
//
// - Nobody joins unasked: an invitation shows who is inviting, and only Accept joins.
// - Straight from iPad to iPad, nothing through the internet (not encrypted, for a quick first contact).
// - One iPad starts (the host) and invites the others; each of them is connected to the host, who
//   passes every word on to the rest (the page does that, js/together.js).
// - Seen by others only while Stand is in front, and only if the person allows it (the same switch
//   as Send nearby); looking for others only while the Play together panel is open.
//
// The page talks to it with window.webkit.messageHandlers.standTogether.postMessage({op, …}) and
// hears back through window.standTogether(type, data). Nothing here runs until the page says "start".
// Info.plist: NSBonjourServices has _stand-play._tcp and _stand-play._udp.

import Foundation
import UIKit
import WebKit
import MultipeerConnectivity

final class StandTogether: NSObject, WKScriptMessageHandler {
    static let shared = StandTogether()
    static let service = "stand-play"
    private weak var webView: WKWebView?
    private var installed = false
    private let kind = UIDevice.current.userInterfaceIdiom == .phone ? "iPhone" : "iPad"
    // (a new one each time Stand starts: nobody can follow a device from one day to the next)
    private let tag = String(UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(10))
    private var name = "Stand"          // (the connection's own name: changed only when nobody is connected)
    private var shownName = "Stand"     // (the name the others see in their list: always the latest)
    private var advertisedName = ""
    private var started = false
    private var visible = false
    private var lookingOn = false
    private var active = true
    private var me: MCPeerID?
    private var session: MCSession?
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var found = [String: (peer: MCPeerID, name: String, kind: String)]()   // by tag, while looking
    private var ids = [MCPeerID: String]()          // every peer met, by its tag
    private var invited = Set<MCPeerID>()            // asked by this iPad (the host)
    private var joinedTo: MCPeerID?                  // the host whose invitation was accepted (a guest)
    private var invite: (peer: MCPeerID, answer: (Bool, MCSession?) -> Void)?
    private var inviteTimer: Timer?
    private var outFiles = [String: (url: URL, handle: FileHandle, name: String, to: [String])]()
    private var progress = [String: NSKeyValueObservation]()
    // (as in StandNearbyShare: looking, being seen and sessions let go are kept, never freed — iOS may
    // still be finishing with them a moment later, and a call into one already freed crashes inside iOS)
    private static var kept: [AnyObject] = []
    private static func keep(_ o: AnyObject?) { if let o = o { kept.append(o); if kept.count > 200 { kept.removeFirst(kept.count - 200) } } }

    func install(on webView: WKWebView) {
        self.webView = webView
        let ucc = webView.configuration.userContentController
        ucc.removeScriptMessageHandler(forName: "standTogether")
        ucc.add(TogetherWeakHandler(self), name: "standTogether")
        let caps = "window.standCaps = Object.assign(window.standCaps || {}, { together: 1 });"
        ucc.addUserScript(WKUserScript(source: caps, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        webView.evaluateJavaScript(caps, completionHandler: nil)
        guard !installed else { return }
        installed = true
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(appActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(appLeaving), name: UIApplication.willResignActiveNotification, object: nil)
    }

    private func js(_ type: String, _ data: [String: Any] = [:]) {
        guard let d = try? JSONSerialization.data(withJSONObject: data), let s = String(data: d, encoding: .utf8) else { return }
        let t = (try? JSONSerialization.data(withJSONObject: [type])).flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        DispatchQueue.main.async { [weak self] in self?.webView?.evaluateJavaScript("window.standTogether && window.standTogether(\(t)[0], \(s))", completionHandler: nil) }
    }
    private func idOf(_ p: MCPeerID) -> String {
        if let t = ids[p] { return t }
        let t = "p" + String(UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(8)); ids[p] = t; return t
    }
    // (one tag, one connection: an iPad met again — Stand opened again, a new connection — takes its
    // place, so a word to it never goes to the old one, which is gone)
    private func remember(_ p: MCPeerID, _ t: String) {
        for (k, v) in ids where v == t && k != p { ids.removeValue(forKey: k) }
        ids[p] = t
    }
    private func peer(_ id: String) -> MCPeerID? {
        let all = ids.filter { $0.value == id }.map { $0.key }
        if let s = session, let c = all.first(where: { s.connectedPeers.contains($0) }) { return c }
        return all.first
    }

    // MARK: - From the page

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let body = message.body as? [String: Any] ?? [:]
        let op = body["op"] as? String ?? ""
        DispatchQueue.main.async { self.handle(op, body) }
    }

    private func handle(_ op: String, _ body: [String: Any]) {
        switch op {
        case "start":
            let n = ((body["name"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let newName = n.isEmpty ? "Stand " + kind : String(n.prefix(40))
            visible = (body["visible"] as? Bool) ?? true
            started = true
            // (a new name only when nobody is connected: the people playing keep seeing the old one until then)
            let busy = !(session?.connectedPeers.isEmpty ?? true)
            shownName = newName
            if (newName != name && !busy) || me == nil { name = newName; rebuild() } else { refresh() }
        case "look":
            lookingOn = (body["on"] as? Bool) ?? false
            if !lookingOn { found.removeAll() }
            refresh(); report()
        case "invite":
            // ask an iPad nearby to join (this one hosts)
            guard let t = body["to"] as? String, let f = found[t], let s = session, let b = browser else { js("invited", ["to": body["to"] as? String ?? "", "ok": false, "why": "gone"]); return }
            var ctx = (body["ctx"] as? [String: Any]) ?? [:]
            ctx["n"] = shownName; ctx["k"] = kind; ctx["t"] = tag
            guard let data = try? JSONSerialization.data(withJSONObject: ctx), data.count < 4000 else { js("invited", ["to": t, "ok": false, "why": "big"]); return }
            remember(f.peer, t)
            invited.insert(f.peer)
            if s.connectedPeers.contains(f.peer) { js("joined", ["id": t, "name": f.name]); return }
            b.invitePeer(f.peer, to: s, withContext: data, timeout: 40)
        case "answer":
            inviteTimer?.invalidate()
            guard let inv = invite else { return }
            invite = nil
            let yes = (body["yes"] as? Bool) ?? false
            if yes { joinedTo = inv.peer }
            inv.answer(yes, yes ? session : nil)
        case "send":
            // a word to everyone connected, or to one (to: an id)
            guard let s = session, let str = body["data"] as? String, let d = str.data(using: .utf8), d.count < 60 * 1024 else { return }
            let to: [MCPeerID]
            if let one = body["to"] as? String { to = peer(one).map { [$0] }?.filter { s.connectedPeers.contains($0) } ?? [] }
            // (a guest speaks to the host alone, who passes it on: the others it may also be joined to
            // by iOS would only throw it away)
            else if let h = joinedTo, s.connectedPeers.contains(h) { to = [h] }
            else { to = s.connectedPeers }
            guard !to.isEmpty else { return }
            try? s.send(d, toPeers: to, with: .reliable)
        case "fileBegin":
            guard let id = body["id"] as? String else { return }
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("play-out-" + id.filter { $0.isLetter || $0.isNumber })
            FileManager.default.createFile(atPath: url.path, contents: nil)
            guard let h = try? FileHandle(forWritingTo: url) else { js("sent", ["id": id, "error": "Could not prepare the file."]); return }
            outFiles[id] = (url, h, (body["name"] as? String) ?? id, (body["to"] as? [String]) ?? [])
        case "fileChunk":
            guard let id = body["id"] as? String, let f = outFiles[id], let b64 = body["data"] as? String, let d = Data(base64Encoded: b64) else { return }
            do { try f.handle.write(contentsOf: d) } catch {
                try? f.handle.close(); try? FileManager.default.removeItem(at: f.url); outFiles.removeValue(forKey: id)
                js("sent", ["id": id, "error": "There is not enough space on this device."]); return
            }
            js("chunk", ["id": id])
        case "fileEnd":
            guard let id = body["id"] as? String, let f = outFiles.removeValue(forKey: id) else { return }
            try? f.handle.close()
            sendResource(id: id, url: f.url, name: f.name, to: f.to)
        case "leave":
            // the end of playing together: everyone let go, ready to start again
            for (_, o) in progress { o.invalidate() }
            progress.removeAll()
            for (_, f) in outFiles { try? f.handle.close(); try? FileManager.default.removeItem(at: f.url) }
            outFiles.removeAll()
            invited.removeAll(); joinedTo = nil
            session?.disconnect()
            rebuild()
        case "drop":
            // one person sent away (the host): only that connection
            if let t = body["id"] as? String, let p = peer(t), let s = session { invited.remove(p); s.cancelConnectPeer(p) }
        default: break
        }
    }

    private func sendResource(id: String, url: URL, name: String, to: [String]) {
        guard let s = session else { try? FileManager.default.removeItem(at: url); js("sent", ["id": id, "error": "Not connected."]); return }
        // (a guest sends to the host alone, as with words)
        let all: [MCPeerID] = { if let h = joinedTo, s.connectedPeers.contains(h) { return [h] }; return s.connectedPeers }()
        let peers = to.isEmpty ? all : to.compactMap { peer($0) }.filter { s.connectedPeers.contains($0) }
        guard !peers.isEmpty else { try? FileManager.default.removeItem(at: url); js("sent", ["id": id, "error": "The others are no longer connected."]); return }
        var left = peers.count, firstErr: Error?
        for p in peers {
            let pid = idOf(p)
            let pr = s.sendResource(at: url, withName: name, toPeer: p) { [weak self] err in
                DispatchQueue.main.async {
                    self?.progress.removeValue(forKey: id + ":" + pid)?.invalidate()
                    if firstErr == nil { firstErr = err }
                    left -= 1
                    if left == 0 {
                        try? FileManager.default.removeItem(at: url)
                        var r: [String: Any] = ["id": id]; if let e = firstErr { r["error"] = e.localizedDescription }
                        self?.js("sent", r)
                    }
                }
            }
            if let pr = pr {
                var last = -1.0
                progress[id + ":" + pid] = pr.observe(\.fractionCompleted) { [weak self] q, _ in
                    let f = q.fractionCompleted
                    if f - last >= 0.05 || f >= 1 { last = f; self?.js("progress", ["id": id, "to": pid, "f": f, "dir": "out"]) }
                }
            }
        }
    }

    // MARK: - Seen and looking

    private func rebuild() {
        advertiser?.delegate = nil; advertiser?.stopAdvertisingPeer(); Self.keep(advertiser); advertiser = nil
        browser?.delegate = nil; browser?.stopBrowsingForPeers(); Self.keep(browser); browser = nil
        session?.delegate = nil; session?.disconnect(); Self.keep(session)
        found.removeAll()
        var dn = ""; for ch in name { if (dn + String(ch)).utf8.count > 60 { break }; dn.append(ch) }
        let id = MCPeerID(displayName: dn.isEmpty ? "Stand" : dn)
        me = id
        // (not encrypted: the first contact is much quicker without the exchange of certificates; it is
        // straight from iPad to iPad, never through the internet, and only between iPads that said yes)
        let s = MCSession(peer: id, securityIdentity: nil, encryptionPreference: .none)
        s.delegate = self
        session = s
        refresh(); report()
    }
    private func refresh() {
        guard started, let id = me else { return }
        let adv = visible && active
        // (a new name: seen at once in the others' lists, without touching anyone connected)
        if adv, let a = advertiser, advertisedName != shownName { a.delegate = nil; a.stopAdvertisingPeer(); Self.keep(a); advertiser = nil }
        if adv && advertiser == nil {
            var nm = ""; for ch in shownName { if (nm + String(ch)).utf8.count > 60 { break }; nm.append(ch) }
            let a = MCNearbyServiceAdvertiser(peer: id, discoveryInfo: ["app": "stand", "k": kind, "t": tag, "v": "1", "n": nm], serviceType: Self.service)
            a.delegate = self; a.startAdvertisingPeer(); advertiser = a; advertisedName = shownName
        } else if !adv, let a = advertiser { a.delegate = nil; a.stopAdvertisingPeer(); Self.keep(a); advertiser = nil }
        let look = lookingOn && active
        if look && browser == nil {
            let b = MCNearbyServiceBrowser(peer: id, serviceType: Self.service)
            b.delegate = self; b.startBrowsingForPeers(); browser = b
        } else if !look, let b = browser { b.delegate = nil; b.stopBrowsingForPeers(); Self.keep(b); browser = nil }
    }
    private func report() {
        let list = found.map { ["id": $0.key, "name": $0.value.name, "kind": $0.value.kind] }.sorted { ($0["name"] ?? "") < ($1["name"] ?? "") }
        js("peers", ["list": list])
    }
    @objc private func appActive() { active = true; refresh() }
    @objc private func appLeaving() { active = false; refresh() }
}

private final class TogetherWeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

extension StandTogether: MCNearbyServiceBrowserDelegate {
    func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        DispatchQueue.main.async {
            guard browser === self.browser, info?["app"] == "stand", let t = info?["t"], t != self.tag else { return }
            let n = (info?["n"]).flatMap { $0.isEmpty ? nil : $0 } ?? peerID.displayName
            self.found[t] = (peerID, n, info?["k"] ?? "iPad")
            self.remember(peerID, t)
            self.report()
        }
    }
    func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        DispatchQueue.main.async {
            guard browser === self.browser else { return }
            for (k, v) in self.found where v.peer == peerID { self.found.removeValue(forKey: k) }
            self.report()
        }
    }
    func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) {
        js("error", ["message": error.localizedDescription])
    }
}

extension StandTogether: MCNearbyServiceAdvertiserDelegate {
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        DispatchQueue.main.async {
            // (one invitation at a time; the page decides — it says yes by itself only to the host it is
            // already playing with, coming back after a break)
            guard advertiser === self.advertiser, self.invite == nil,
                  let c = context, let ctx = (try? JSONSerialization.jsonObject(with: c)) as? [String: Any] else { invitationHandler(false, nil); return }
            if let t = ctx["t"] as? String { self.remember(peerID, t) }
            self.invite = (peerID, invitationHandler)
            var d = ctx; d["n"] = String(((ctx["n"] as? String) ?? peerID.displayName).prefix(40)); d["from"] = self.idOf(peerID)
            self.js("invite", d)
            self.inviteTimer?.invalidate()
            self.inviteTimer = Timer.scheduledTimer(withTimeInterval: 38, repeats: false) { [weak self] _ in
                guard let self = self, let inv = self.invite else { return }
                self.invite = nil; inv.answer(false, nil); self.js("inviteGone", [:])
            }
        }
    }
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didNotStartAdvertisingPeer error: Error) {
        js("error", ["message": error.localizedDescription])
    }
}

extension StandTogether: MCSessionDelegate {
    func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        DispatchQueue.main.async {
            guard session === self.session else { return }
            switch state {
            case .connected:
                // (only the ones this iPad asked, or the host it said yes to)
                // (others iOS joins in on its own — the host's other guests — are left be: sending one of them
                // away made iOS try again and again, and the host's own connection wait while it did)
                if self.invited.contains(peerID) || peerID == self.joinedTo { self.js("joined", ["id": self.idOf(peerID), "name": peerID.displayName]) }
            case .notConnected:
                if self.invited.contains(peerID) || peerID == self.joinedTo { self.js("left", ["id": self.idOf(peerID)]) }
            default: break
            }
        }
    }
    func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        guard data.count < 64 * 1024, let s = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async {
            guard session === self.session, self.invited.contains(peerID) || peerID == self.joinedTo else { return }
            self.js("said", ["from": self.idOf(peerID), "data": s])
        }
    }
    func session(_ session: MCSession, didReceiveCertificate certificate: [Any]?, fromPeer peerID: MCPeerID, certificateHandler: @escaping (Bool) -> Void) {
        // (without an answer here some iOS versions drop the encrypted connection at once)
        DispatchQueue.main.async {
            certificateHandler(session === self.session && (self.invited.contains(peerID) || peerID == self.joinedTo || self.invite?.peer == peerID))
        }
    }
    func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) { stream.close() }
    func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {
        DispatchQueue.main.async {
            guard session === self.session, self.invited.contains(peerID) || peerID == self.joinedTo else { progress.cancel(); return }
            let pid = self.idOf(peerID)
            var last = -1.0
            self.progress["in-" + pid + resourceName] = progress.observe(\.fractionCompleted) { [weak self] q, _ in
                let f = q.fractionCompleted
                if f - last >= 0.05 || f >= 1 { last = f; self?.js("progress", ["name": resourceName, "from": pid, "f": f, "dir": "in"]) }
            }
        }
    }
    func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {
        // (moved out of the temporary place MultipeerConnectivity gives, before this call returns)
        var dest: URL?
        if error == nil, let src = localURL {
            let d = incomingDir.appendingPathComponent("play-" + UUID().uuidString + ".standplay")
            if (try? FileManager.default.moveItem(at: src, to: d)) != nil || (try? FileManager.default.copyItem(at: src, to: d)) != nil { dest = d }
        }
        DispatchQueue.main.async {
            let pid = self.idOf(peerID)
            self.progress.removeValue(forKey: "in-" + pid + resourceName)?.invalidate()
            guard session === self.session, self.invited.contains(peerID) || peerID == self.joinedTo, let d = dest else {
                if let d = dest { try? FileManager.default.removeItem(at: d) }
                self.js("file", ["name": resourceName, "from": pid, "error": error?.localizedDescription ?? "failed"])
                return
            }
            self.js("file", ["name": resourceName, "from": pid, "path": "/__incoming/" + d.lastPathComponent])
        }
    }
}
