// StandNativeExtras.swift
// The direct link between the iPad and the iPhone apps (MultipeerConnectivity: the way AirDrop finds
// devices — same Wi-Fi, or just nearby over Apple's peer-to-peer Wi-Fi; no internet, no codes).
// Everything the camera link and the practice sharing need goes through it:
//   • small messages (JSON strings), reliable
//   • live preview frames (JPEG), sent one at a time (the next one goes when the iPad has shown the last)
//   • whole files (the finished video), with progress
// The web app checks window.standCaps.peer and falls back to its own internet route when it is missing.
//
// Setup: StandNativeExtras.shared.install(on: webView) right after the WKWebView is created, and
// NSBonjourServices = ["_stand-link._tcp", "_stand-link._udp", "_stand-fast._tcp"] in Info.plist
// (NSLocalNetworkUsageDescription is already there).
//
// Two lanes. Devices already linked also meet on a fast lane (StandFastLink.swift: Bonjour and one TCP
// connection, proved with the same pair key and encrypted), which connects within a second and finds
// each other again at once after a drop. Everything to a device goes over the fast lane when it is
// there, else over MultipeerConnectivity, never both; a device reached either way counts once.
// Linking with a code, and older builds, use MultipeerConnectivity only.

import Foundation
import UIKit
import WebKit
import MultipeerConnectivity
import Network
import CryptoKit
import Security

// Linking once (a code), then always: two devices only connect when they have been linked before
// with a four-digit code, or while both are on the "link a device" screen. Each linked device is
// remembered (its id and a secret key, made at the linking); every later connection proves, with
// that key, that it is the same device. Nothing from a device that has not proved it reaches the
// page, and nothing from the page goes to it.
private struct LinkedDevice: Codable { var key: String; var kind: String; var at: Double; var stale: Bool? }

// The link's secrets in the Keychain, for this device only: never in an iCloud or computer backup,
// never moved to a new iPad (a device restored from a backup is linked again with a code).
private enum StandKeychain {
    static func get(_ account: String) -> Data? { read(account).data }
    // (the status too: "not there" is not the same as "could not be read just now", which happens
    // before the iPhone is first unlocked after a restart; then nothing may be made anew or written over)
    static func read(_ account: String) -> (data: Data?, missing: Bool) {
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "stand.link",
                                kSecAttrAccount as String: account, kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var out: CFTypeRef?
        let st = SecItemCopyMatching(q as CFDictionary, &out)
        return (st == errSecSuccess ? out as? Data : nil, st == errSecItemNotFound)
    }
    @discardableResult static func set(_ account: String, _ data: Data) -> Bool {
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "stand.link", kSecAttrAccount as String: account]
        let attrs: [String: Any] = [kSecValueData as String: data, kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        if SecItemUpdate(q as CFDictionary, attrs as CFDictionary) == errSecSuccess { return true }
        var add = q; for (k, v) in attrs { add[k] = v }
        return SecItemAdd(add as CFDictionary, nil) == errSecSuccess
    }
}

final class StandNativeExtras: NSObject {
    static let shared = StandNativeExtras()

    private weak var webView: WKWebView?
    private var inbox: [String] = []
    private var delivering = false
    private var framePending = false
    private let serviceType = "stand-link"          // must match NSBonjourServices
    private let token = UUID().uuidString           // decides which side invites (only one does)
    private var peerID: MCPeerID?
    private var session: MCSession?
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var invited = [MCPeerID: Date]()
    private var displayName = "Stand"
    private var lastInvitation = Date.distantPast

    // linking (all of it touched on the main thread only)
    private let kind = UIDevice.current.userInterfaceIdiom == .phone ? "iPhone" : "iPad"
    private var keychainUnreadable = false
    private lazy var deviceId: String = {
        let r = StandKeychain.read("device")
        if let data = r.data, let s = String(data: data, encoding: .utf8), !s.isEmpty { return s }
        let s = UUID().uuidString
        if !r.missing { keychainUnreadable = true; return s }   // (for now only: the real one comes back once readable)
        StandKeychain.set("device", Data(s.utf8))
        UserDefaults.standard.removeObject(forKey: "standDeviceID")   // (an earlier test build kept it there)
        return s
    }()
    private lazy var linked: [String: LinkedDevice] = {
        // (an earlier test build kept them in the settings: moved to the Keychain, once)
        let d = UserDefaults.standard
        if let old = d.data(forKey: "standLinked") { d.removeObject(forKey: "standLinked"); StandKeychain.set("linked", old) }
        let r = StandKeychain.read("linked")
        if r.data == nil && !r.missing { keychainUnreadable = true }
        guard let data = r.data,
              let m = try? JSONDecoder().decode([String: LinkedDevice].self, from: data) else { return [:] }
        return m
    }()
    private func saveLinked() {
        if keychainUnreadable { StandLog.write("linked devices not saved: the Keychain could not be read"); return }   // (never written over with an empty list)
        if let data = try? JSONEncoder().encode(linked) { StandKeychain.set("linked", data) }
    }
    private var peerDev = [MCPeerID: String]()      // which device each peer is (from what it announces)
    private var peerKind = [MCPeerID: String]()
    private var verified = Set<MCPeerID>()          // proved to be a linked device: the only ones used
    private var myNonce = [MCPeerID: String]()
    private var pairMode = false
    private var pairTimer: Timer?
    private struct Pairing { let peer: MCPeerID; let shower: Bool; let code: String; var theirNonce: String; var tries: Int; var typed: String?; var pendingKey: String? }
    private var codesShown = 0                       // new codes in this time on the linking screen
    private var announced = Set<String>()           // devices not linked that were said to be nearby (once each)
    private var pairing: Pairing?
    private func allowed(_ d: String?) -> Bool { guard let d = d, !d.isEmpty, d != deviceId else { return false }; return pairMode || linked[d] != nil }

    // files being written from the page, then sent
    private var outFiles = [String: (url: URL, handle: FileHandle, meta: [String: Any])]()
    private var progressObservers = [String: NSKeyValueObservation]()

    func install(on webView: WKWebView) {
        self.webView = webView
        let ucc = webView.configuration.userContentController
        ucc.removeScriptMessageHandler(forName: "standPeer")
        ucc.add(WeakScriptHandler(self), name: "standPeer")
        let caps = "window.standCaps = Object.assign(window.standCaps || {}, { peer: 4 });"   // 3: file pieces are acknowledged; 4: linking with a code
        ucc.addUserScript(WKUserScript(source: caps, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        webView.evaluateJavaScript(caps, completionHandler: nil)
        // reminders for the practice plan (StandReminders.swift)
        StandReminders.shared.install(on: webView)
        // sound and microphone after the background, a call or an audio reset (StandAudioKeeper.swift)
        StandAudioKeeper.shared.install(on: webView)
        NotificationCenter.default.addObserver(self, selector: #selector(appActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(appLeaving), name: UIApplication.willResignActiveNotification, object: nil)
    }

    // MARK: - JavaScript helpers

    private func js(_ source: String) {
        DispatchQueue.main.async { [weak self] in self?.webView?.evaluateJavaScript(source, completionHandler: nil) }
    }
    private func jsValue(_ v: Any?) -> String {
        guard let v = v, let data = try? JSONSerialization.data(withJSONObject: v, options: [.fragmentsAllowed]),
              let out = String(data: data, encoding: .utf8) else { return "null" }
        return out
    }

    // MARK: - Messages from the page

    private func handle(_ op: String, _ body: [String: Any]) {
        switch op {
        case "start":
            let name = (body["name"] as? String) ?? UIDevice.current.name
            if whenActive({ [weak self] in self?.startPeer(name: name) }) { return }
            startPeer(name: name)
        case "stop":
            if whenActive({ [weak self] in self?.stopPeer() }) { return }
            stopPeer()
        case "send":
            guard let str = body["data"] as? String, let data = ("J" + str).data(using: .utf8) else { return }
            send(data, mode: .reliable)
        case "frame":
            // a JPEG preview frame, base64
            guard let b64 = body["data"] as? String, let jpeg = Data(base64Encoded: b64) else { return }
            var data = Data([UInt8(ascii: "F")]); data.append(jpeg)
            send(data, mode: .reliable, frame: true)
        case "fileBegin":
            guard let id = body["id"] as? String else { return }
            let ext = ((body["ext"] as? String) ?? "bin").filter { $0.isLetter || $0.isNumber }
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("out-" + id + "." + ext)
            FileManager.default.createFile(atPath: url.path, contents: nil)
            guard let h = try? FileHandle(forWritingTo: url) else { reportFile(id, error: "Could not prepare the file."); return }
            outFiles[id] = (url, h, (body["meta"] as? [String: Any]) ?? [:])
        case "fileChunk":
            guard let id = body["id"] as? String, let f = outFiles[id], let b64 = body["data"] as? String, let d = Data(base64Encoded: b64) else { return }
            do { try f.handle.write(contentsOf: d) } catch {
                // (a full disk: the sending stops with a message, never a crash)
                try? f.handle.close(); try? FileManager.default.removeItem(at: f.url); outFiles.removeValue(forKey: id)
                reportFile(id, error: "There is not enough space on this device.")
                return
            }
            // the page sends the next piece only when this one is written (a long video never piles up in memory)
            js("window.standPeerChunkOk && window.standPeerChunkOk(\(jsValue(id)))")
        case "fileEnd":
            guard let id = body["id"] as? String, let f = outFiles.removeValue(forKey: id) else { return }
            try? f.handle.close()
            sendFile(id: id, url: f.url, meta: f.meta)
        case "pairMode":
            setPairMode((body["on"] as? Bool) ?? false)
        case "pairCode":
            guard let code = body["code"] as? String, var p = pairing, !p.shower else { return }
            p.typed = code; pairing = p   // (kept: the other device must prove it knows the same code)
            sendAuth(["op": "pc", "m": mac(code, p.theirNonce + "|pair")], to: p.peer)
        case "openSettings":
            // (Settings › Stand: where "Local Network" is turned on again after a "Don't Allow")
            if let u = URL(string: UIApplication.openSettingsURLString) { DispatchQueue.main.async { UIApplication.shared.open(u) } }
        case "localNet":
            checkLocalNetwork()
        case "pairList":
            reportLinked()
        case "pairForget":
            let d = body["d"] as? String
            let gone = d == nil ? Array(linked.keys) : [d!]
            for g in gone { linked.removeValue(forKey: g) }
            saveLinked()
            if let s = session { for p in s.connectedPeers where peerDev[p].map({ gone.contains($0) }) ?? false { verified.remove(p); s.cancelConnectPeer(p) } }
            for (dev, fc) in fastBy where gone.contains(dev) { fc.close("forgotten") }
            if linked.isEmpty { fastStop() }
            reportLinked(); reportPeers()
        case "fastSelfTest":
            // (only in the simulator test: the fast lane end to end inside this app)
            guard ProcessInfo.processInfo.arguments.contains("-standSelfTest") else { return }
            FastSelfTest.run { [weak self] ok, detail in
                StandLog.write("link: fast lane self-test " + (ok ? "ok " : "FAIL ") + detail)
                self?.js("window.standFastSelfTest && window.standFastSelfTest(\(ok), \(self?.jsValue(detail) ?? "null"))")
            }
        case "fastSelfTestBonjour":
            guard ProcessInfo.processInfo.arguments.contains("-standSelfTest") else { return }
            FastSelfTest.bonjour { [weak self] ok, detail in
                self?.js("window.standFastSelfTestBonjour && window.standFastSelfTestBonjour(\(ok), \(self?.jsValue(detail) ?? "null"))")
            }
        default:
            break
        }
    }

    // (only to the devices that proved they are linked)
    private var linkedPeers: [MCPeerID] { (session?.connectedPeers ?? []).filter { verified.contains($0) } }
    // Each linked device once: over its fast lane when there is one, else over MultipeerConnectivity.
    // (a picture is let go when the fast lane still has a lot to hand on: the page sends the next one)
    private func send(_ data: Data, mode: MCSessionSendDataMode, frame: Bool = false) {
        var reached = Set<String>()
        for (d, fc) in fastBy where !fc.closed && !fc.retired {
            reached.insert(d)
            if frame && fc.pendingBytes > 1_500_000 { continue }
            fc.send(data)
        }
        guard let s = session else { return }
        let to = linkedPeers.filter { p in peerDev[p].map { !reached.contains($0) } ?? true }
        guard !to.isEmpty else { return }
        do { try s.send(data, toPeers: to, with: mode) } catch { }
    }

    private func sendFile(id: String, url: URL, meta: [String: Any]) {
        var m = meta; m["id"] = id; m["ext"] = url.pathExtension
        let name = jsValue(m)
        if let fc = fastBy.values.first(where: { !$0.closed && !$0.retired }) {
            var lastF = -1.0, lastT = 0.0
            fc.sendFile(id: id, url: url, name: name, progress: { [weak self] f in
                let t = CACurrentMediaTime()
                if f < 1 && (f - lastF < 0.01 || t - lastT < 0.1) { return }
                lastF = f; lastT = t
                self?.js("window.standPeerProgress && window.standPeerProgress(\(self?.jsValue(id) ?? "null"), \(f), 'out')")
            }, done: { [weak self] err in
                try? FileManager.default.removeItem(at: url)
                if let e = err { self?.reportFile(id, error: e) }
                else { self?.js("window.standPeerSent && window.standPeerSent(\(self?.jsValue(id) ?? "null"), null)") }
            })
            return
        }
        guard let s = session, let peer = linkedPeers.first else { try? FileManager.default.removeItem(at: url); reportFile(id, error: "The iPad is not connected."); return }
        let progress = s.sendResource(at: url, withName: name, toPeer: peer) { [weak self] error in
            DispatchQueue.main.async {
                self?.progressObservers.removeValue(forKey: id)
                try? FileManager.default.removeItem(at: url)
                if let e = error { self?.reportFile(id, error: e.localizedDescription) }
                else { self?.js("window.standPeerSent && window.standPeerSent(\(self?.jsValue(id) ?? "null"), null)") }
            }
        }
        if let p = progress {
            // (told to the page at most every 1 % and 0.1 s: every tiny step woke the page thousands of times)
            var lastF = -1.0, lastT = 0.0
            progressObservers[id] = p.observe(\.fractionCompleted, options: [.new]) { [weak self] p, _ in
                let f = p.fractionCompleted, t = CACurrentMediaTime()
                if f < 1 && (f - lastF < 0.01 || t - lastT < 0.1) { return }
                lastF = f; lastT = t
                self?.js("window.standPeerProgress && window.standPeerProgress(\(self?.jsValue(id) ?? "null"), \(f), 'out')")
            }
        }
    }
    private func reportFile(_ id: String, error: String) {
        js("window.standPeerSent && window.standPeerSent(\(jsValue(id)), \(jsValue(error)))")
    }

    // MARK: - The link

    private func startPeer(name: String) {
        // (the device itself decides "iPhone" or "iPad": the two must never announce the same name)
        let kind = UIDevice.current.userInterfaceIdiom == .phone ? "iPhone" : "iPad"
        displayName = name.hasPrefix("Stand ") ? "Stand " + kind : String(name.prefix(50))
        if session != nil { reportPeers(); restartDiscovery(); fastStart(); fastDialDue(); return }
        // (just taken down: a new looking only after 3 s)
        let since = Date().timeIntervalSince(stoppedAt)
        if since < 3 { DispatchQueue.main.asyncAfter(deadline: .now() + (3 - since)) { [weak self] in if self?.session == nil { self?.startPeer(name: name) } }; return }
        let id = Self.savedPeerID(displayName)
        // (always encrypted, the same on both sides: "optional" made the two sometimes argue and drop)
        let s = MCSession(peer: id, securityIdentity: nil, encryptionPreference: .required)
        s.delegate = self
        peerID = id
        session = s
        newLooking()
        fastStart()
        scheduleRest(after: 120)
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in self?.checkLocalNetwork() }
        startWatch()
    }

    // ---------- "Local Network": allowed, or turned off ----------
    // iOS asks once whether Stand may find devices on the network; a quick "Don't Allow" and the iPad
    // and iPhone can never see each other, with no word of why. Looked at with a browser of Apple's
    // Network framework: refused, it waits with the "policy denied" error, and the page says so (and
    // offers Settings). The browser is only looked at, never stopped while the looking runs.
    private var lnBrowser: NWBrowser?
    private var lnSaid = ""
    private func checkLocalNetwork() {
        if lnBrowser != nil { return }
        let params = NWParameters(); params.includePeerToPeer = true
        let b = NWBrowser(for: .bonjour(type: "_stand-link._tcp", domain: nil), using: params)
        b.stateUpdateHandler = { [weak self] st in
            guard let self = self else { return }
            var said = ""
            switch st {
            case .waiting(let err), .failed(let err):
                if case .dns(let code) = err, Int(code) == -65570 { said = "denied" }   // (kDNSServiceErr_PolicyDenied)
            case .ready: said = "ok"
            default: break
            }
            if !said.isEmpty && said != self.lnSaid {
                self.lnSaid = said
                StandLog.write("link: local network " + said)
                self.js("window.standLocalNet && window.standLocalNet(\(self.jsValue(said)))")
            }
        }
        b.start(queue: .main)
        lnBrowser = b
        Self.kept.append(b)
        // (looked at for a while, then left: a new look the next time Stand comes to the front)
        DispatchQueue.main.asyncAfter(deadline: .now() + 12) { [weak self] in
            guard let self = self, self.lnBrowser === b else { return }
            b.stateUpdateHandler = nil; b.cancel(); self.lnBrowser = nil
        }
    }

    // ---------- finding each other again by itself ----------
    // A linked device not connected for a while, with Stand in front: the looking is made anew (the
    // old one retired first, the new one a few seconds later, the way that never upset iOS). Without
    // this, after the two lost each other the iPhone sometimes never found the iPad again until
    // "look again" was pressed.
    private var watch: Timer?
    private var lastConnected = Date()
    private var lastRenew = Date.distantPast
    private func startWatch() {
        if watch != nil { return }
        watch = Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { [weak self] _ in
            guard let self = self, let s = self.session else { return }
            // (connected on the fast lane counts too: the looking is never made anew for nothing,
            // each new looking being a moment iOS's network code can trip on)
            if !s.connectedPeers.isEmpty || !self.fastBy.isEmpty { self.lastConnected = Date(); return }
            guard UIApplication.shared.applicationState == .active, self.looking, !self.linked.isEmpty, self.pairing == nil, !self.pairMode,
                  Date().timeIntervalSince(self.lastConnected) > 30, Date().timeIntervalSince(self.lastRenew) > 45 else { return }
            self.lastRenew = Date()
            StandLog.write("link: none found for a while, looking anew")
            self.retireLooking()
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
                guard let self = self, self.session != nil, self.browser == nil, UIApplication.shared.applicationState == .active else { return }
                self.newLooking()
            }
        }
    }

    // The same identity every time (Apple's advice): a new one each start left the other device
    // seeing an old "ghost" of this one, and the two then failed to connect, or dropped.
    private static func savedPeerID(_ name: String) -> MCPeerID {
        let d = UserDefaults.standard
        if let data = d.data(forKey: "standPeerID"), d.string(forKey: "standPeerName") == name,
           let id = try? NSKeyedUnarchiver.unarchivedObject(ofClass: MCPeerID.self, from: data) { return id }
        let id = MCPeerID(displayName: name)
        if let data = try? NSKeyedArchiver.archivedData(withRootObject: id, requiringSecureCoding: true) {
            d.set(data, forKey: "standPeerID"); d.set(name, forKey: "standPeerName")
        }
        return id
    }

    private func stopPeer() {
        restTimer?.invalidate(); restTimer = nil; searching = false; looking = false
        // (no more calls from them once let go: one arriving for a link being taken down could crash)
        stoppedAt = Date()
        retireLooking()
        if let s = session { Self.kept.append(s) }
        session?.delegate = nil; session?.disconnect(); session = nil
        invited.removeAll(); seen.removeAll()
        verified.removeAll(); myNonce.removeAll(); pairing = nil
        fastStop()
        reportPeers()
    }

    // MARK: - Linking

    private func mac(_ key: String, _ msg: String) -> String {
        let code = HMAC<SHA256>.authenticationCode(for: Data(msg.utf8), using: SymmetricKey(data: Data(key.utf8)))
        return Data(code).base64EncodedString()
    }
    private func sendAuth(_ obj: [String: Any], to peer: MCPeerID) {
        guard let s = session, s.connectedPeers.contains(peer),
              let json = try? JSONSerialization.data(withJSONObject: obj) else { return }
        var data = Data([UInt8(ascii: "A")]); data.append(json)
        do { try s.send(data, toPeers: [peer], with: .reliable) } catch { }
    }
    private func drop(_ peer: MCPeerID) {
        verified.remove(peer)
        if pairing?.peer == peer { pairing = nil }
        session?.cancelConnectPeer(peer)
    }
    // An old link left over: the other device was closed or restarted, but iOS here still counts it as
    // connected for a while (up to a minute), and turned away the new link it asked for. That left
    // the two not finding each other when one was opened after the other. Now: when such a device asks
    // again (or is seen anew), it is asked "are you there?"; with no answer in 2 s the old link is let
    // go, and the new one is taken.
    private var lastHeard = [MCPeerID: Date]()
    private var ghostCheck = Set<MCPeerID>()
    private func checkGhost(_ peer: MCPeerID) {
        // (only a Stand that answers "are you there?": an older one never would)
        guard let s = session, s.connectedPeers.contains(peer), !ghostCheck.contains(peer), seen[peer]?["g"] == "1" else { return }
        ghostCheck.insert(peer)
        let asked = Date()
        do { try s.send(Data([UInt8(ascii: "P")]), toPeers: [peer], with: .reliable) } catch { }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            guard let self = self else { return }
            self.ghostCheck.remove(peer)
            guard let s2 = self.session, s2 === s, s2.connectedPeers.contains(peer) else { return }
            if let h = self.lastHeard[peer], h >= asked { return }   // (it answered: a real link)
            StandLog.write("link: an old link to \(peer.displayName) was left over, let go")
            self.verified.remove(peer); self.myNonce.removeValue(forKey: peer)
            s2.cancelConnectPeer(peer)
            self.reportPeers()
            // and asked again at once, if it is in sight
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
                guard let self = self, self.looking, let br = self.browser, let info = self.seen[peer], let s3 = self.session, !s3.connectedPeers.contains(peer) else { return }
                self.invited.removeValue(forKey: peer); self.found(br, peer, info)
            }
        }
    }
    private func setPairMode(_ on: Bool) {
        pairTimer?.invalidate(); pairTimer = nil
        pairMode = on
        if on { codesShown = 0 }
        if on {
            // (a few minutes at most: never left open by mistake)
            pairTimer = Timer.scheduledTimer(withTimeInterval: 300, repeats: false) { [weak self] _ in
                self?.setPairMode(false); self?.js("window.standPairEvent && window.standPairEvent('timeout', {})")
            }
            // the Stand devices already in sight are asked at once
            if let br = browser, session != nil {
                for (peer, info) in seen { invited.removeValue(forKey: peer); found(br, peer, info) }
            }
        } else if let p = pairing {
            pairing = nil
            if !verified.contains(p.peer) { session?.cancelConnectPeer(p.peer) }
        }
    }
    private func reportLinked() {
        let list = linked.map { ["d": $0.key, "kind": $0.value.kind, "at": $0.value.at, "stale": $0.value.stale ?? false] as [String: Any] }
            .sorted { (($0["at"] as? Double) ?? 0) > (($1["at"] as? Double) ?? 0) }
        js("window.standPairEvent && window.standPairEvent('list', \(jsValue(["list": list, "me": kind] as [String: Any])))")
    }
    // A device has just connected: each side says who it is, with a fresh random number to prove against.
    private func greet(_ peer: MCPeerID) {
        let n = UUID().uuidString
        myNonce[peer] = n
        let theirs = peerDev[peer]
        sendAuth(["op": "hi", "d": deviceId, "k": kind, "n": n, "pm": pairMode, "tr": theirs.map { linked[$0] != nil } ?? false], to: peer)
        // (not proved, and not linking, within a while: let go)
        DispatchQueue.main.asyncAfter(deadline: .now() + 25) { [weak self] in
            guard let self = self, let s = self.session, s.connectedPeers.contains(peer), !self.verified.contains(peer), self.pairing?.peer != peer else { return }
            StandLog.write("link: not proved, let go")
            self.drop(peer)
        }
    }
    private func handleAuth(_ peer: MCPeerID, _ m: [String: Any]) {
        guard let op = m["op"] as? String else { return }
        switch op {
        case "hi":
            guard let d = m["d"] as? String, let n = m["n"] as? String, d != deviceId else { drop(peer); return }
            if let known = peerDev[peer], known != d { drop(peer); return }   // (says it is another device than it announced)
            peerDev[peer] = d
            let theirKind = (m["k"] as? String) ?? "iPad"
            peerKind[peer] = theirKind
            let theyLink = (m["pm"] as? Bool) ?? false, theyTrust = (m["tr"] as? Bool) ?? false
            if pairMode && theyLink {
                // both on the linking screen: a new code, even if the two were linked before
                // (one at a time; a second "hi" from the same device makes no new code, but its newest
                // number is the one both prove against)
                guard pairing == nil else { if pairing?.peer == peer { pairing?.theirNonce = n } else { drop(peer) }; return }
                // (a few codes per visit to the linking screen: guessing by trying again and again is no use)
                codesShown += 1
                guard codesShown <= 4 else { drop(peer); js("window.standPairEvent && window.standPairEvent('timeout', {})"); return }
                let iShow = (kind == "iPad" && theirKind != "iPad") || (kind == theirKind && deviceId < d)
                let code = String(format: "%04d", Int.random(in: 0...9999))
                pairing = Pairing(peer: peer, shower: iShow, code: code, theirNonce: n, tries: 0, typed: nil, pendingKey: nil)
                if iShow { js("window.standPairEvent && window.standPairEvent('show', \(jsValue(["code": code, "kind": theirKind])))") }
                else { js("window.standPairEvent && window.standPairEvent('ask', \(jsValue(["kind": theirKind])))") }
            } else if let dev = linked[d], theyTrust {
                sendAuth(["op": "proof", "m": mac(dev.key, n + "|" + deviceId)], to: peer)
            } else if theyTrust {
                // linked there, but no longer here (forgotten on this device): they are told so
                sendAuth(["op": "forgot"], to: peer)
                DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.drop(peer) }
            } else if !pairMode {
                drop(peer)
            }
        case "proof":
            guard let d = peerDev[peer], let dev = linked[d], let n = myNonce[peer], let got = m["m"] as? String else { drop(peer); return }
            if got == mac(dev.key, n + "|" + d) {
                verified.insert(peer)
                if linked[d]?.stale == true { linked[d]?.stale = nil; saveLinked(); reportLinked() }
                StandLog.write("link: linked device proved")
                reportPeers()
            } else {
                // (the two hold different keys: shown in Settings as "link again")
                StandLog.write("link: proof did not match")
                if linked[d]?.stale != true { linked[d]?.stale = true; saveLinked(); reportLinked() }
                drop(peer)
            }
        case "pc":
            // (the code typed on the other device, proved without sending it; at most five tries, then no more)
            guard var p = pairing, p.peer == peer, p.shower, p.pendingKey == nil, let n = myNonce[peer], let got = m["m"] as? String else { return }
            guard p.tries < 5 else { drop(peer); return }
            if got == mac(p.code, n + "|pair") {
                var bytes = [UInt8](repeating: 0, count: 32)
                _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
                let key = Data(bytes).base64EncodedString()
                p.pendingKey = key; pairing = p
                // the key goes, with this device's own proof that it knows the code; it is kept only
                // once the other device says it has it (a link dropped right then leaves no half link)
                sendAuth(["op": "key", "k": key, "m": mac(p.code, p.theirNonce + "|show")], to: peer)
            } else {
                p.tries += 1; pairing = p
                let left = 5 - p.tries
                sendAuth(["op": "bad", "left": left], to: peer)
                js("window.standPairEvent && window.standPairEvent('bad', \(jsValue(["left": left, "here": true] as [String: Any])))")
                if left <= 0 { drop(peer) }
            }
        case "key":
            // (kept only from the device that showed the code: it proves it knows it)
            guard let p = pairing, p.peer == peer, !p.shower, let typed = p.typed, let n = myNonce[peer], let d = peerDev[peer],
                  let key = m["k"] as? String, !key.isEmpty, let proof = m["m"] as? String else { return }
            guard proof == mac(typed, n + "|show") else { StandLog.write("link: key without proof"); drop(peer); return }
            let k = peerKind[peer] ?? "iPad"
            linked[d] = LinkedDevice(key: key, kind: k, at: Date().timeIntervalSince1970 * 1000, stale: nil)
            saveLinked()
            sendAuth(["op": "ok", "m": mac(key, p.theirNonce + "|ok")], to: peer)
            pairing = nil
            verified.insert(peer)
            StandLog.write("link: linked a new device")
            js("window.standPairEvent && window.standPairEvent('done', \(jsValue(["kind": k])))")
            reportLinked(); reportPeers()
            fastFails.removeAll(); fastStart()
        case "ok":
            // the other device has the key (it proves it): now it is kept here too
            guard let p = pairing, p.peer == peer, p.shower, let key = p.pendingKey, let n = myNonce[peer], let d = peerDev[peer],
                  let got = m["m"] as? String, got == mac(key, n + "|ok") else { return }
            let k = peerKind[peer] ?? "iPhone"
            linked[d] = LinkedDevice(key: key, kind: k, at: Date().timeIntervalSince1970 * 1000, stale: nil)
            saveLinked()
            pairing = nil
            verified.insert(peer)
            StandLog.write("link: linked a new device")
            js("window.standPairEvent && window.standPairEvent('done', \(jsValue(["kind": k])))")
            reportLinked(); reportPeers()
            fastFails.removeAll(); fastStart()
        case "bad":
            let left = (m["left"] as? Int) ?? 0
            js("window.standPairEvent && window.standPairEvent('bad', \(jsValue(["left": left])))")
        case "forgot":
            // (said by a device that has not proved anything: nothing is deleted on its word; the link
            // is shown as "link again" in Settings, and a new code puts it right)
            if let d = peerDev[peer], linked[d] != nil, linked[d]?.stale != true { linked[d]?.stale = true; saveLinked(); reportLinked() }
            drop(peer)
        default:
            break
        }
    }

    // After a drop the two find each other again WITHOUT stopping the looking: every stop and start of
    // the looking was followed, now and then, by iOS closing the app (a crash inside its own network
    // code a moment later; the logs showed it right after "looking again", each time). The looking
    // simply goes on; the devices it still sees are asked again, after a pause.
    private var seen: [MCPeerID: [String: String]] = [:]
    private var lastRestart = Date.distantPast
    private func restartDiscovery() {
        DispatchQueue.main.async {
            self.invited = self.invited.filter { Date().timeIntervalSince($0.value) < Self.reinviteAfter }
            guard Date().timeIntervalSince(self.lastRestart) > 6 else { return }
            self.lastRestart = Date()
            guard !self.seen.isEmpty else { return }   // (none in sight: found again by itself when it comes)
            StandLog.write("link: asking again")
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) {
                guard self.looking, let br = self.browser, let s = self.session, s.connectedPeers.isEmpty, UIApplication.shared.applicationState == .active else { return }
                for (peer, info) in self.seen { self.invited.removeValue(forKey: peer); self.found(br, peer, info) }
            }
        }
    }
    // (the looking now goes on while Stand is open; it stops only when Stand goes to the background)
    private var searching = false
    // (an invitation is given 15 s, and not made again meanwhile: the encrypted handshake can take
    // over 8 s, and cutting it at 8 s and starting again made linking take a minute or more; 20 s and
    // 22 s before made a lost invitation cost almost half a minute)
    private static let inviteTimeout: TimeInterval = 15
    private static let reinviteAfter: TimeInterval = 16
    // (looking for the other device right now: never started twice, never asked to invite while stopped.
    // iOS calls "became active" also after Control Center, a notification or Face ID, without the app
    // having been in the background: starting the looking again while it was running crashed the
    // app on the iPhone, inside iOS's own network code)
    private var looking = false
    private var restTimer: Timer?
    private func scheduleRest(after secs: TimeInterval) { }

    private func reportPeers() {
        if !Thread.isMainThread { DispatchQueue.main.async { self.reportPeers() }; return }
        // (a device reached both ways counts once)
        var names: [String] = [], seenDev = Set<String>()
        for (d, fc) in fastBy.sorted(by: { $0.key < $1.key }) where !fc.closed { seenDev.insert(d); names.append(fc.theirName) }
        for p in linkedPeers {
            if let d = peerDev[p] { if seenDev.contains(d) { continue }; seenDev.insert(d) }
            names.append(p.displayName)
        }
        let n = names.count
        js("window.standPeerState && window.standPeerState(\(n), \(jsValue(names)))")
    }

    // Leaving Stand and coming back. iOS pauses an app's network looking when the app is put away and
    // resumes it when it comes back; that pause and resume of iOS's own, and stopping and starting the
    // same looking again ourselves, both crashed the app now and then inside iOS's network code
    // (CFNetwork _BrowserCancel: the crash report of 7 Nov, and the same crash in the simulator tests,
    // where it came after leaving with nothing playing). So: the looking is stopped by Stand itself the
    // moment Stand stops being in front (before iOS gets to it), its objects are never used again and
    // never freed (iOS may still finish cancelling them a moment later), and a NEW looking is made a
    // moment after Stand is in front again.
    private static var kept: [AnyObject] = []
    private var stoppedAt = Date.distantPast
    private var lookAgain: DispatchWorkItem?
    private func newLooking() {
        guard let id = peerID, session != nil, advertiser == nil, browser == nil else { return }
        let adv = MCNearbyServiceAdvertiser(peer: id, discoveryInfo: ["app": "stand", "t": token, "d": deviceId, "k": kind, "g": "1"], serviceType: serviceType)
        adv.delegate = self
        advertiser = adv
        let br = MCNearbyServiceBrowser(peer: id, serviceType: serviceType)
        br.delegate = self
        browser = br
        adv.startAdvertisingPeer()
        br.startBrowsingForPeers()
        searching = true; looking = true
    }
    private func retireLooking() {
        lookAgain?.cancel(); lookAgain = nil
        if let a = advertiser { a.delegate = nil; a.stopAdvertisingPeer(); Self.kept.append(a) }
        if let b = browser { b.delegate = nil; b.stopBrowsingForPeers(); Self.kept.append(b) }
        advertiser = nil; browser = nil
        if looking { stoppedAt = Date() }
        looking = false; searching = false
        seen.removeAll(); invited.removeAll()
    }
    @objc private func appLeaving() {
        guard session != nil else { return }
        retireLooking()
        fastPause()
    }
    @objc private func appActive() {
        if session != nil {
            // the fast lane: dialled again at once to the devices it knew, and found anew a moment later
            fastResume.cancel()
            let w = DispatchWorkItem { [weak self] in
                guard let self = self, self.session != nil, UIApplication.shared.applicationState == .active else { return }
                self.fastStart()
            }
            fastResume = w
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4, execute: w)
            for d in fastSeen.keys { fastForgive(d) }
            fastDialDue()
        }
        guard session != nil, browser == nil else { return }
        lookAgain?.cancel()
        let w = DispatchWorkItem { [weak self] in
            guard let self = self, self.session != nil, UIApplication.shared.applicationState == .active else { return }
            self.lookAgain = nil
            self.newLooking()
        }
        lookAgain = w
        let wait = max(1.5, 3 - Date().timeIntervalSince(stoppedAt))
        DispatchQueue.main.asyncAfter(deadline: .now() + wait, execute: w)
        DispatchQueue.main.asyncAfter(deadline: .now() + wait + 2) { [weak self] in self?.lastConnected = Date(); self?.checkLocalNetwork() }
    }
    // (asked to start or stop while Stand is in the background: done once it is open again)
    private func whenActive(_ f: @escaping () -> Void) -> Bool {
        guard UIApplication.shared.applicationState == .background else { return false }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
            guard self != nil else { return }
            if UIApplication.shared.applicationState == .background { _ = self?.whenActive(f) } else { f() }
        }
        return true
    }

    // MARK: - The fast lane (linked devices only; StandFastLink.swift)
    //
    // Each device advertises itself (a hash of its id) and looks for the linked devices' services.
    // The device with the smaller id dials as soon as it sees the other; the other dials too if no
    // connection has come within a second (one of them may see the other first). Should both
    // connections arrive, both devices keep the same one: the one dialled by the smaller id, else
    // the newest. A connection that drops, or goes silent for 5 s, is dialled again at once.
    // The listener and the browser are taken down by Stand itself the moment it stops being in front
    // (as the MultipeerConnectivity looking is, see appLeaving), their objects kept, never freed, and
    // made anew when Stand is in front again; connections already open are left as they are.
    private var fastListener: NWListener?
    private var fastBrowser: NWBrowser?
    private var fastTimer: Timer?
    private var fastConns: [FastConn] = []                 // all open ones, proving or proved
    private var fastBy = [String: FastConn]()             // the one used for each linked device
    private var fastSeen = [String: [NWEndpoint]]()       // linked devices in sight, and where
    private var fastWaitFrom = [String: CFTimeInterval]()  // (for the device that dials second)
    private var fastFails = [String: (n: Int, until: CFTimeInterval)]()
    private var fastRot = [String: Int]()
    private var fastVisible = Set<String>()
    private static let proofFailed = 1000
    private func fastForgive(_ d: String) { if let f = fastFails[d], f.n < Self.proofFailed { fastFails.removeValue(forKey: d) } }
    private var fastLastTick = CACurrentMediaTime()
    private var fastResume = DispatchWorkItem {}
    private static var fastKept: [AnyObject] = []
    private func keepFast(_ o: AnyObject) {
        Self.fastKept.append(o)
        if Self.fastKept.count > 64 { Self.fastKept.removeFirst(Self.fastKept.count - 64) }   // (long since cancelled)
    }

    private func fastStart() {
        _ = deviceId   // (read first: it says whether the Keychain could be read)
        guard session != nil, !linked.isEmpty, !keychainUnreadable else { return }
        if fastTimer == nil {
            fastLastTick = CACurrentMediaTime()
            fastTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.fastTick() }
        }
        guard UIApplication.shared.applicationState == .active else { return }
        if fastListener == nil {
            do {
                let l = try NWListener(using: FastConn.params())
                l.service = NWListener.Service(name: FastConn.serviceName(deviceId), type: FastConn.serviceType)
                l.newConnectionHandler = { [weak self] c in self?.fastAccept(c) }
                l.stateUpdateHandler = { [weak self, weak l] st in
                    guard let self = self, let l = l, self.fastListener === l else { return }
                    if case .failed(let e) = st {
                        StandLog.write("link: fast listener failed \(e)")
                        self.retireFastListener()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.fastStart() }
                    }
                }
                l.start(queue: .main)
                fastListener = l
            } catch { StandLog.write("link: no fast listener \(error)") }
        }
        if fastBrowser == nil {
            let bp = NWParameters(); bp.includePeerToPeer = true
            let b = NWBrowser(for: .bonjour(type: FastConn.serviceType, domain: nil), using: bp)
            b.browseResultsChangedHandler = { [weak self, weak b] results, _ in
                guard let self = self, let b = b, self.fastBrowser === b else { return }
                self.fastResults(results)
            }
            b.stateUpdateHandler = { [weak self, weak b] st in
                guard let self = self, let b = b, self.fastBrowser === b else { return }
                if case .failed(let e) = st {
                    StandLog.write("link: fast browser failed \(e)")
                    self.retireFastBrowser()
                    DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.fastStart() }
                }
            }
            b.start(queue: .main)
            fastBrowser = b
        } else if let b = fastBrowser {
            // (a device just linked may already be in sight)
            fastResults(b.browseResults)
        }
    }
    private func retireFastListener() {
        guard let l = fastListener else { return }
        fastListener = nil
        l.newConnectionHandler = nil; l.stateUpdateHandler = nil; l.cancel(); keepFast(l)
    }
    private func retireFastBrowser() {
        guard let b = fastBrowser else { return }
        fastBrowser = nil
        fastVisible.removeAll()
        b.browseResultsChangedHandler = nil; b.stateUpdateHandler = nil; b.cancel(); keepFast(b)
    }
    // Stand is leaving the front: no more advertising or looking (open connections stay)
    private func fastPause() {
        fastResume.cancel()
        retireFastListener(); retireFastBrowser()
    }
    private func fastStop() {
        fastPause()
        fastTimer?.invalidate(); fastTimer = nil
        for c in fastConns { c.close("link stopped") }
        fastConns.removeAll(); fastBy.removeAll(); fastSeen.removeAll(); fastWaitFrom.removeAll()
        reportPeers()
    }

    private func fastResults(_ results: Set<NWBrowser.Result>) {
        var byName = [String: String]()
        for d in linked.keys { byName[FastConn.serviceName(d)] = d }
        var now = [String: [NWEndpoint]]()
        for r in results {
            guard case .service(let name, _, _, _) = r.endpoint else { continue }
            // (a name made anew by Bonjour when two were the same for a moment: "name (2)")
            let base = String(name.prefix(FastConn.serviceName(deviceId).count))
            guard let d = byName[base], d != deviceId else { continue }
            now[d, default: []].append(r.endpoint)
        }
        let t = CACurrentMediaTime()
        for d in now.keys where fastSeen[d] == nil { fastWaitFrom[d] = t }
        // (a device that comes into sight again is dialled at once, whatever failed before it went)
        for d in now.keys where !fastVisible.contains(d) { fastForgive(d) }
        fastVisible = Set(now.keys)
        // (a device no longer in sight is kept: dialled again when Stand comes back, before the new looking finds it)
        for (d, eps) in now { fastSeen[d] = eps }
        fastDialDue()
    }

    private func fastBusy(_ d: String) -> Bool {
        fastConns.contains { !$0.closed && ($0.target == d || $0.theirId == d) }
    }
    private func fastDialDue() {
        guard session != nil, fastTimer != nil, UIApplication.shared.applicationState == .active else { return }
        let t = CACurrentMediaTime()
        for (d, eps) in fastSeen where !eps.isEmpty && linked[d] != nil && fastBy[d] == nil && !fastBusy(d) {
            if let f = fastFails[d], f.until > t { continue }
            if deviceId > d, t - (fastWaitFrom[d] ?? 0) < 1.0, (fastFails[d]?.n ?? 0) == 0 { continue }   // (the other one dials first)
            let i = fastRot[d] ?? 0
            fastDial(d, eps[i % eps.count])
        }
    }
    private func makeFast(_ c: NWConnection, dialed: Bool) -> FastConn {
        let fc = FastConn(c, dialed: dialed, myId: deviceId, myName: displayName, myKind: kind, inDir: incomingDir,
                          keyFor: { [weak self] d in self?.linked[d]?.key })
        fc.onVerified = { [weak self] fc in self?.fastVerified(fc) }
        fc.onClosed = { [weak self] fc, why in self?.fastClosed(fc, why) }
        fc.onMessage = { [weak self] fc, kind, payload in
            guard let self = self, fc.verified else { return }
            if kind == UInt8(ascii: "J") { if let str = String(data: payload, encoding: .utf8) { self.deliver(str) } }
            else if kind == UInt8(ascii: "F") { self.gotFrame(payload) }
        }
        fc.onFileProgress = { [weak self] _, id, f in
            self?.js("window.standPeerProgress && window.standPeerProgress(\(self?.jsValue(id) ?? "null"), \(f), 'in')")
        }
        fc.onFile = { [weak self] _, meta, url, err in
            guard let self = self else { return }
            if let url = url { self.js("window.standPeerFile && window.standPeerFile(\(self.jsValue(meta)), \(self.jsValue("/__incoming/" + url.lastPathComponent)), null)") }
            else { self.js("window.standPeerFile && window.standPeerFile(\(self.jsValue(meta)), null, \(self.jsValue(err ?? "failed")))") }
        }
        fastConns.append(fc)
        return fc
    }
    private func fastDial(_ d: String, _ ep: NWEndpoint) {
        let fc = makeFast(NWConnection(to: ep, using: FastConn.params()), dialed: true)
        fc.target = d
        fc.start()
    }
    private func fastAccept(_ c: NWConnection) {
        // (only so many at once that have not proved themselves: anything else on the network is turned away)
        guard session != nil, fastConns.filter({ !$0.verified }).count < 8 else { c.cancel(); return }
        makeFast(c, dialed: false).start()
    }
    private func fastVerified(_ fc: FastConn) {
        guard let d = fc.theirId, linked[d] != nil else { fc.close("not linked"); return }
        fastFails.removeValue(forKey: d)
        if let old = fastBy[d], old !== fc, !old.closed {
            // Two at once (both dialled): both devices keep the same one, the one the smaller id
            // dialled. Otherwise the new one: the other device dialled again because, for it, the
            // old one is gone (here it would be found silent only seconds later).
            let pref = min(deviceId, d)
            let oldPref = (old.dialed ? deviceId : d) == pref, newPref = (fc.dialed ? deviceId : d) == pref
            if fc.verifiedAt - old.verifiedAt < 3 && oldPref && !newPref { fc.retire(); return }
            old.retire()
        }
        fastBy[d] = fc
        StandLog.write("link: fast lane to \(fc.theirKind) connected in \(Int((fc.verifiedAt - fc.created) * 1000)) ms")
        reportPeers()
    }
    private func fastClosed(_ fc: FastConn, _ why: String) {
        fastConns.removeAll { $0 === fc }
        let d = fc.theirId ?? fc.target
        if let d = d {
            if fastBy[d] === fc {
                fastBy.removeValue(forKey: d)
                StandLog.write("link: fast lane to \(fc.theirKind) closed: " + why)
                reportPeers()
            }
            let t = CACurrentMediaTime()
            fastWaitFrom[d] = t
            if !fc.verified && !fc.retired {
                // (not reached: the next way there, and a little longer each time; a key that does not
                // match waits long, MultipeerConnectivity then says what is wrong)
                fastRot[d, default: 0] += 1
                let n = (fastFails[d].map { $0.n < Self.proofFailed ? $0.n : 0 } ?? 0) + 1
                if why.contains("proof") || why.contains("not linked") { fastFails[d] = (Self.proofFailed, t + 30) }
                else { fastFails[d] = (n, t + (n <= 2 ? 0 : min(pow(2, Double(n - 2)), 10))) }
            }
        }
        // dialled again at once (from the next turn, never from inside the closing)
        DispatchQueue.main.async { [weak self] in self?.fastDialDue() }
    }
    private func fastTick() {
        let now = CACurrentMediaTime()
        let stalled = now - fastLastTick > 2.5
        fastLastTick = now
        for c in fastConns { c.tick(now, stalled: stalled) }
        fastDialDue()
    }
}

// MARK: - WKScriptMessageHandler

extension StandNativeExtras: WKScriptMessageHandler {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let op = body["op"] as? String else { return }
        if message.name == "standPeer" { handle(op, body) }
    }
}

/// Keeps WKUserContentController from holding StandNativeExtras strongly.
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

// MARK: - MCSessionDelegate

extension StandNativeExtras: MCSessionDelegate {
    func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        StandLog.write("link: \(peerID.displayName) " + (state == .connected ? "connected" : state == .connecting ? "connecting" : "not connected"))
        if state == .connected { DispatchQueue.main.async { guard self.session === session else { return }; self.greet(peerID) } }
        if state == .notConnected {
            DispatchQueue.main.async {
                self.invited.removeValue(forKey: peerID)
                self.verified.remove(peerID); self.myNonce.removeValue(forKey: peerID); self.lastHeard.removeValue(forKey: peerID)
                if self.pairing?.peer == peerID { self.pairing = nil; self.js("window.standPairEvent && window.standPairEvent('lost', {})") }
                self.reportPeers()
            }
            // find each other again by itself
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in
                guard let self = self, self.session === session, session.connectedPeers.isEmpty else { return }
                self.restartDiscovery()
            }
        }
    }
    func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        guard let kind = data.first else { return }
        DispatchQueue.main.async { self.lastHeard[peerID] = Date() }
        if kind == UInt8(ascii: "P") {
            // "are you there?": answered at once (an old link left over from before is found out this way)
            do { try session.send(Data([UInt8(ascii: "Q")]), toPeers: [peerID], with: .reliable) } catch { }
            return
        }
        if kind == UInt8(ascii: "Q") { return }
        if kind == UInt8(ascii: "A") {
            guard let m = (try? JSONSerialization.jsonObject(with: data.dropFirst())) as? [String: Any] else { return }
            DispatchQueue.main.async { guard self.session === session else { return }; self.handleAuth(peerID, m) }
        } else if kind == UInt8(ascii: "J") {
            guard let str = String(data: data.dropFirst(), encoding: .utf8) else { return }
            DispatchQueue.main.async { guard self.verified.contains(peerID) else { return }; self.deliver(str) }
        } else if kind == UInt8(ascii: "F") {
            // (a picture still on its way to the page: this one is let go, never piled up)
            DispatchQueue.main.async { guard self.verified.contains(peerID) else { return }; self.gotFrame(data.dropFirst()) }
        }
    }
    private func gotFrame(_ jpeg: Data) {
        guard !framePending, let wv = webView else { return }
        framePending = true
        wv.callAsyncJavaScript("window.standPeerFrame && window.standPeerFrame(b)", arguments: ["b": jpeg.base64EncodedString()], in: nil, in: .page) { [weak self] _ in self?.framePending = false }
    }
    // Messages to the page one after the other, each handed over as it is (a page of a score is a few
    // megabytes: written into a script, escaped, several at once, they took the memory of the iPad
    // or iPhone and the app was closed by iOS).
    private func deliver(_ str: String) {
        inbox.append(str)
        pumpInbox()
    }
    private func pumpInbox() {
        guard !delivering, !inbox.isEmpty, let wv = webView else { return }
        delivering = true
        let str = inbox.removeFirst()
        wv.callAsyncJavaScript("window.standPeerMessage && window.standPeerMessage(m)", arguments: ["m": str], in: nil, in: .page) { [weak self] _ in
            self?.delivering = false
            self?.pumpInbox()
        }
    }
    func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) {}
    func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {
        let meta = (try? JSONSerialization.jsonObject(with: Data(resourceName.utf8))) as? [String: Any] ?? [:]
        let id = (meta["id"] as? String) ?? ""
        DispatchQueue.main.async {
            var lastF = -1.0, lastT = 0.0
            self.progressObservers["in-" + id] = progress.observe(\.fractionCompleted, options: [.new]) { [weak self] p, _ in
                let f = p.fractionCompleted, t = CACurrentMediaTime()
                if f < 1 && (f - lastF < 0.01 || t - lastT < 0.1) { return }
                lastF = f; lastT = t
                self?.js("window.standPeerProgress && window.standPeerProgress(\(self?.jsValue(id) ?? "null"), \(f), 'in')")
            }
        }
    }
    func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {
        var meta = (try? JSONSerialization.jsonObject(with: Data(resourceName.utf8))) as? [String: Any] ?? [:]
        let id = (meta["id"] as? String) ?? UUID().uuidString
        DispatchQueue.main.async { self.progressObservers.removeValue(forKey: "in-" + id) }
        guard error == nil, let src = localURL else {
            js("window.standPeerFile && window.standPeerFile(\(jsValue(meta)), null, \(jsValue(error?.localizedDescription ?? "failed")))")
            return
        }
        let ext = ((meta["ext"] as? String) ?? "mp4").filter { $0.isLetter || $0.isNumber }
        let dest = incomingDir.appendingPathComponent("link-" + id + "." + (ext.isEmpty ? "mp4" : ext))
        try? FileManager.default.removeItem(at: dest)
        do { try FileManager.default.moveItem(at: src, to: dest) } catch {
            do { try FileManager.default.copyItem(at: src, to: dest) } catch {
                js("window.standPeerFile && window.standPeerFile(\(jsValue(meta)), null, \(jsValue(error.localizedDescription)))")
                return
            }
        }
        meta["size"] = (try? FileManager.default.attributesOfItem(atPath: dest.path)[.size] as? NSNumber)?.intValue ?? 0
        let done = meta
        DispatchQueue.main.async {
            // (from a device that has not proved it is linked: thrown away)
            guard self.verified.contains(peerID) else { try? FileManager.default.removeItem(at: dest); return }
            self.js("window.standPeerFile && window.standPeerFile(\(self.jsValue(done)), \(self.jsValue("/__incoming/" + dest.lastPathComponent)), null)")
        }
    }
}

// MARK: - Advertiser / browser

extension StandNativeExtras: MCNearbyServiceAdvertiserDelegate {
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID,
                    withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        // only Stand invites (the context says so, and which device it is); only a linked device, or
        // any Stand device while this one is on the linking screen
        let ctx = context.flatMap { String(data: $0, encoding: .utf8) } ?? ""
        let d: String? = ctx.hasPrefix("stand2|") ? String(ctx.dropFirst(7)) : nil
        // (the link's state is only ever touched on the main thread: an invitation arriving while the
        // link was being stopped read a session half taken down)
        DispatchQueue.main.async {
            let s = self.session
            // (already linked to that device: no second link to it, which made the two drop each other)
            let already = s?.connectedPeers.contains(peerID) ?? false
            let ok = self.allowed(d)
            if ok, let d = d { self.peerDev[peerID] = d }
            // (only an invitation taken holds back this device's own: one turned down, while this
            // device was not yet linking, must not stop it from asking a moment later)
            if ok && s != nil && !already { self.lastInvitation = Date() }
            invitationHandler(ok && s != nil && !already, s)
            if ok && already { self.checkGhost(peerID) }
        }
    }
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didNotStartAdvertisingPeer error: Error) {
        js("window.standPeerError && window.standPeerError(\(jsValue(error.localizedDescription)))")
    }
}

extension StandNativeExtras: MCNearbyServiceBrowserDelegate {
    func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        DispatchQueue.main.async { if info?["app"] == "stand" { self.seen[peerID] = info ?? [:] }; self.found(browser, peerID, info) }
    }
    private func found(_ browser: MCNearbyServiceBrowser, _ peerID: MCPeerID, _ info: [String: String]?) {
        guard info?["app"] == "stand", let s = session, browser === self.browser else { return }
        // a Stand device nearby that is not linked yet: the page is told, once (it may offer to link it);
        // nothing connects to it
        if let d = info?["d"], d != deviceId, linked[d] == nil, !pairMode, !announced.contains(d) {
            announced.insert(d)
            js("window.standPairEvent && window.standPairEvent('nearby', \(jsValue(["d": d, "kind": info?["k"] ?? "iPhone"])))")
        }
        // (only linked devices, or any while linking; an older Stand without linking is not asked)
        guard let d = info?["d"], allowed(d) else { return }
        peerDev[peerID] = d
        // only one of the two invites the other (the one with the smaller token); but when that one
        // cannot see this device (it happens: one side finds the other first), this one invites
        // after a few seconds instead
        guard let theirs = info?["t"] else { return }
        if token > theirs {
            // (1.2 s: long enough for the other one's own invitation to arrive first, short enough not to be felt)
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { [weak self] in
                guard let self = self, self.looking, browser === self.browser, let s2 = self.session, s2 === s else { return }
                if s2.connectedPeers.contains(peerID) { self.checkGhost(peerID); return }
                if Date().timeIntervalSince(self.lastInvitation) < 3 { return }
                if let at = self.invited[peerID], Date().timeIntervalSince(at) < Self.reinviteAfter { return }
                self.invited[peerID] = Date()
                browser.invitePeer(peerID, to: s2, withContext: ("stand2|" + self.deviceId).data(using: .utf8), timeout: Self.inviteTimeout)
            }
            return
        }
        DispatchQueue.main.async {
            guard self.looking, browser === self.browser, s === self.session else { return }
            if let at = self.invited[peerID], Date().timeIntervalSince(at) < Self.reinviteAfter { return }
            guard !s.connectedPeers.contains(peerID) else { self.checkGhost(peerID); return }
            self.invited[peerID] = Date()
            browser.invitePeer(peerID, to: s, withContext: ("stand2|" + self.deviceId).data(using: .utf8), timeout: Self.inviteTimeout)
        }
    }
    func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        DispatchQueue.main.async { self.invited.removeValue(forKey: peerID); self.seen.removeValue(forKey: peerID) }
    }
    func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) {
        js("window.standPeerError && window.standPeerError(\(jsValue(error.localizedDescription)))")
    }
}
