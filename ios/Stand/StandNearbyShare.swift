// StandNearbyShare.swift
// Sending scores, recordings and files to someone else's Stand nearby (an iPad or iPhone that is
// not linked to this one). Its own MultipeerConnectivity service ("stand-share"), apart from the
// link between your own devices (StandNativeExtras.swift), which it never touches.
//
// - Nothing arrives unasked: the device receiving is shown who is sending and what (how many, how
//   big), and only an Accept lets the two connect. Anything sent without that is never read.
// - Encrypted (MCSession .required), straight from device to device (same Wi-Fi, or Apple's
//   peer-to-peer Wi-Fi), nothing through the internet. Files go as they are, at their full size.
// - A device can be seen by others only while Stand is in front, and only if the person allows it
//   (Settings › Linked devices); looking for others happens only while the Send panel is open.
//
// The page talks to it with window.webkit.messageHandlers.standNear.postMessage({op, …}) and hears
// back through window.standNear(type, data).
// Info.plist: NSBonjourServices has _stand-share._tcp and _stand-share._udp.

import Foundation
import UIKit
import WebKit
import MultipeerConnectivity

final class StandNearbyShare: NSObject, WKScriptMessageHandler {
    static let shared = StandNearbyShare()
    static let service = "stand-share"
    private weak var webView: WKWebView?
    private var installed = false
    private let kind = UIDevice.current.userInterfaceIdiom == .phone ? "iPhone" : "iPad"
    // (a new one each time Stand starts: nobody can follow a device from one day to the next)
    private let tag = String(UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(10))
    private var name = "Stand"
    private var visible = false          // the page allows being seen
    private var lookingOn = false        // the Send panel is open
    private var active = true
    private var me: MCPeerID?
    private var session: MCSession?
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var found = [String: (peer: MCPeerID, name: String, kind: String)]()   // by tag
    // sending
    private var target: MCPeerID?
    private var offerTimer: Timer?
    private var outFiles = [String: (url: URL, handle: FileHandle, name: String)]()
    private var progress = [String: NSKeyValueObservation]()
    // receiving
    private var invite: (peer: MCPeerID, answer: (Bool, MCSession?) -> Void)?
    private var inviteTimer: Timer?
    private var from: MCPeerID?           // the one whose sending was accepted
    private var allowedBytes: Int64 = 0
    private var gotBytes: Int64 = 0

    func install(on webView: WKWebView) {
        self.webView = webView
        let ucc = webView.configuration.userContentController
        ucc.removeScriptMessageHandler(forName: "standNear")
        ucc.add(NearWeakHandler(self), name: "standNear")
        let caps = "window.standCaps = Object.assign(window.standCaps || {}, { near: 1 });"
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
        DispatchQueue.main.async { [weak self] in self?.webView?.evaluateJavaScript("window.standNear && window.standNear(\(t)[0], \(s))", completionHandler: nil) }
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
            // (the name others see; the page chooses it: iOS no longer gives the device's own name)
            let n = ((body["name"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let newName = n.isEmpty ? "Stand " + kind : String(n.prefix(40))
            visible = (body["visible"] as? Bool) ?? true
            if newName != name || me == nil { name = newName; rebuild() } else { refresh() }
        case "look":
            lookingOn = (body["on"] as? Bool) ?? false
            if !lookingOn { found.removeAll() }
            refresh(); report()
        case "offer":
            // ask a device to take what is to be sent: it says yes or no
            guard let t = body["to"] as? String, let f = found[t], let s = session, let b = browser else { js("offer", ["ok": false, "why": "gone"]); return }
            var ctx = (body["ctx"] as? [String: Any]) ?? [:]
            ctx["n"] = name; ctx["k"] = kind
            guard let data = try? JSONSerialization.data(withJSONObject: ctx), data.count < 4000 else { js("offer", ["ok": false, "why": "big"]); return }
            if s.connectedPeers.contains(f.peer) { s.cancelConnectPeer(f.peer) }
            target = f.peer
            b.invitePeer(f.peer, to: s, withContext: data, timeout: 60)
            offerTimer?.invalidate()
            offerTimer = Timer.scheduledTimer(withTimeInterval: 62, repeats: false) { [weak self] _ in
                guard let self = self, let p = self.target, !(self.session?.connectedPeers.contains(p) ?? false) else { return }
                self.target = nil; self.js("offer", ["ok": false, "why": "noanswer"])
            }
        case "answer":
            // the person here said yes or no to what someone nearby wants to send
            inviteTimer?.invalidate()
            guard let inv = invite else { return }
            invite = nil
            let yes = (body["yes"] as? Bool) ?? false
            if yes {
                from = inv.peer
                allowedBytes = Int64((body["bytes"] as? NSNumber)?.int64Value ?? 0) + 64 * 1024 * 1024
                gotBytes = 0
            }
            inv.answer(yes, yes ? session : nil)
        case "fileBegin":
            guard let id = body["id"] as? String else { return }
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("near-out-" + id.filter { $0.isLetter || $0.isNumber })
            FileManager.default.createFile(atPath: url.path, contents: nil)
            guard let h = try? FileHandle(forWritingTo: url) else { js("sent", ["id": id, "error": "Could not prepare the file."]); return }
            outFiles[id] = (url, h, (body["name"] as? String) ?? id)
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
            sendResource(id: id, url: f.url, name: f.name, temp: true)
        case "sendPath":
            // a video kept by the app (/__media/…): sent from where it is, never copied first
            guard let id = body["id"] as? String, let p = body["path"] as? String, p.hasPrefix("/__media/") else { return }
            let f = mediaDir.appendingPathComponent(String(p.dropFirst("/__media/".count))).standardizedFileURL
            guard f.path.hasPrefix(mediaDir.standardizedFileURL.path), FileManager.default.fileExists(atPath: f.path) else { js("sent", ["id": id, "error": "The video is no longer here."]); return }
            sendResource(id: id, url: f, name: (body["name"] as? String) ?? id, temp: false)
        case "say":
            // a short word to the other device (all sent; all arrived)
            guard let s = session, let str = body["data"] as? String, let d = str.data(using: .utf8) else { return }
            let to = (body["to"] as? String) == "from" ? from : target
            guard let p = to, s.connectedPeers.contains(p) else { return }
            try? s.send(d, toPeers: [p], with: .reliable)
        case "end":
            // done (or given up): the two let go of each other
            offerTimer?.invalidate()
            for (_, o) in progress { o.invalidate() }
            progress.removeAll()
            for (_, f) in outFiles { try? f.handle.close(); try? FileManager.default.removeItem(at: f.url) }
            outFiles.removeAll()
            target = nil; from = nil
            session?.disconnect()
            rebuild()
        default: break
        }
    }

    private func sendResource(id: String, url: URL, name: String, temp: Bool) {
        guard let s = session, let p = target, s.connectedPeers.contains(p) else {
            if temp { try? FileManager.default.removeItem(at: url) }
            js("sent", ["id": id, "error": "The other device is no longer connected."]); return
        }
        let pr = s.sendResource(at: url, withName: name, toPeer: p) { [weak self] err in
            if temp { try? FileManager.default.removeItem(at: url) }
            DispatchQueue.main.async {
                self?.progress.removeValue(forKey: id)?.invalidate()
                var r: [String: Any] = ["id": id]; if let e = err { r["error"] = e.localizedDescription }
                self?.js("sent", r)
            }
        }
        if let pr = pr {
            var last = -1.0
            progress[id] = pr.observe(\.fractionCompleted) { [weak self] q, _ in
                let f = q.fractionCompleted
                if f - last >= 0.02 || f >= 1 { last = f; self?.js("progress", ["id": id, "f": f, "dir": "out"]) }
            }
        }
    }

    // MARK: - Seen and looking

    private func rebuild() {
        advertiser?.stopAdvertisingPeer(); advertiser?.delegate = nil; advertiser = nil
        browser?.stopBrowsingForPeers(); browser?.delegate = nil; browser = nil
        session?.disconnect(); session?.delegate = nil
        found.removeAll()
        // (a device's name may be at most 63 bytes: cut by bytes, never in the middle of a letter)
        var dn = ""; for ch in name { if (dn + String(ch)).utf8.count > 60 { break }; dn.append(ch) }
        let id = MCPeerID(displayName: dn.isEmpty ? "Stand" : dn)
        me = id
        let s = MCSession(peer: id, securityIdentity: nil, encryptionPreference: .required)
        s.delegate = self
        session = s
        refresh(); report()
    }
    private func refresh() {
        guard let id = me else { return }
        let adv = visible && active
        if adv && advertiser == nil {
            let a = MCNearbyServiceAdvertiser(peer: id, discoveryInfo: ["app": "stand", "k": kind, "t": tag, "v": "1"], serviceType: Self.service)
            a.delegate = self; a.startAdvertisingPeer(); advertiser = a
        } else if !adv, let a = advertiser { a.stopAdvertisingPeer(); a.delegate = nil; advertiser = nil }
        let look = lookingOn && active
        if look && browser == nil {
            let b = MCNearbyServiceBrowser(peer: id, serviceType: Self.service)
            b.delegate = self; b.startBrowsingForPeers(); browser = b
        } else if !look, let b = browser { b.stopBrowsingForPeers(); b.delegate = nil; browser = nil }
    }
    private func report() {
        let list = found.map { ["id": $0.key, "name": $0.value.name, "kind": $0.value.kind] }.sorted { ($0["name"] ?? "") < ($1["name"] ?? "") }
        js("peers", ["list": list])
    }
    @objc private func appActive() { active = true; refresh() }
    @objc private func appLeaving() {
        // (a sending under way goes on while it can; only being seen and looking stop)
        active = false; refresh()
    }
}

private final class NearWeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

extension StandNearbyShare: MCNearbyServiceBrowserDelegate {
    func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        DispatchQueue.main.async {
            guard browser === self.browser, info?["app"] == "stand", let t = info?["t"], t != self.tag else { return }
            self.found[t] = (peerID, peerID.displayName, info?["k"] ?? "iPad")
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

extension StandNearbyShare: MCNearbyServiceAdvertiserDelegate {
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        DispatchQueue.main.async {
            // (one at a time; and never while sending or receiving)
            guard advertiser === self.advertiser, self.invite == nil, self.from == nil, self.target == nil,
                  let c = context, let ctx = (try? JSONSerialization.jsonObject(with: c)) as? [String: Any] else { invitationHandler(false, nil); return }
            self.invite = (peerID, invitationHandler)
            var d = ctx; d["n"] = String(((ctx["n"] as? String) ?? peerID.displayName).prefix(40))
            self.js("invite", d)
            // (no answer in a while: no)
            self.inviteTimer?.invalidate()
            self.inviteTimer = Timer.scheduledTimer(withTimeInterval: 55, repeats: false) { [weak self] _ in
                guard let self = self, let inv = self.invite else { return }
                self.invite = nil; inv.answer(false, nil); self.js("inviteGone", [:])
            }
        }
    }
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didNotStartAdvertisingPeer error: Error) {
        js("error", ["message": error.localizedDescription])
    }
}

extension StandNearbyShare: MCSessionDelegate {
    func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        DispatchQueue.main.async {
            guard session === self.session else { return }
            switch state {
            case .connected:
                if peerID == self.target { self.offerTimer?.invalidate(); self.js("offer", ["ok": true]) }
                else if peerID == self.from { self.js("connected", [:]) }
                else { session.cancelConnectPeer(peerID) }
            case .notConnected:
                if peerID == self.target { self.js("gone", ["dir": "out"]) }
                if peerID == self.from { self.js("gone", ["dir": "in"]) }
            default: break
            }
        }
    }
    func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        guard data.count < 64 * 1024, let s = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async {
            guard session === self.session, peerID == self.from || peerID == self.target else { return }
            self.js("said", ["data": s, "dir": peerID == self.from ? "in" : "out"])
        }
    }
    func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) { stream.close() }
    func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {
        DispatchQueue.main.async {
            guard session === self.session, peerID == self.from else { progress.cancel(); return }
            var last = -1.0
            self.progress["in-" + resourceName] = progress.observe(\.fractionCompleted) { [weak self] q, _ in
                let f = q.fractionCompleted
                if f - last >= 0.02 || f >= 1 { last = f; self?.js("progress", ["name": resourceName, "f": f, "dir": "in", "done": q.completedUnitCount, "of": q.totalUnitCount]) }
            }
        }
    }
    func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {
        // (moved out of the temporary place MultipeerConnectivity gives, before this call returns)
        var dest: URL?
        if error == nil, let src = localURL {
            let ext = ((((try? JSONSerialization.jsonObject(with: Data(resourceName.utf8))) as? [String: Any])?["ext"] as? String) ?? "bin").filter { $0.isLetter || $0.isNumber }
            let d = incomingDir.appendingPathComponent("near-" + UUID().uuidString + "." + (ext.isEmpty ? "bin" : String(ext.prefix(8))))
            if (try? FileManager.default.moveItem(at: src, to: d)) != nil || (try? FileManager.default.copyItem(at: src, to: d)) != nil { dest = d }
        }
        let size = dest.flatMap { (try? FileManager.default.attributesOfItem(atPath: $0.path))?[.size] as? NSNumber }?.int64Value ?? 0
        DispatchQueue.main.async {
            self.progress.removeValue(forKey: "in-" + resourceName)?.invalidate()
            // (only from the one that was accepted, and no more than was said: anything else is thrown away)
            guard session === self.session, peerID == self.from, let d = dest else {
                if let d = dest { try? FileManager.default.removeItem(at: d) }
                if peerID == self.from { self.js("file", ["name": resourceName, "error": error?.localizedDescription ?? "failed"]) }
                return
            }
            self.gotBytes += size
            if self.gotBytes > self.allowedBytes {
                try? FileManager.default.removeItem(at: d)
                self.js("file", ["name": resourceName, "error": "more than was said"]); session.cancelConnectPeer(peerID); return
            }
            self.js("file", ["name": resourceName, "path": "/__incoming/" + d.lastPathComponent, "size": size])
        }
    }
}
