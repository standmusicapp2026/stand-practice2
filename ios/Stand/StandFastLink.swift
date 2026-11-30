// StandFastLink.swift
// The fast lane between two devices that are already linked (StandNativeExtras.swift): a plain TCP
// connection of Apple's Network framework, found with Bonjour ("_stand-fast._tcp", same Wi-Fi or
// Apple's peer-to-peer Wi-Fi). It connects in well under a second, where MultipeerConnectivity's
// invitations and encrypted handshake took many seconds and now and then never finished.
// MultipeerConnectivity stays: linking with a code, and older builds, still go through it.
//
// On the wire: frames of a 4-byte length (big-endian) and a body.
//   Before proving:  'H' + JSON {v, d, n, nm, k}   hello: the device's id, a fresh random number
//                    'R' + JSON {m}                 proof: HMAC of both numbers with the pair's key
//   After proving:   ChaCha20-Poly1305 (ciphertext + tag), one key per direction made with HKDF from
//                    the pair's key and both numbers; the nonce is a counter, so a frame replayed,
//                    dropped or reordered fails to open and the connection is closed.
//   Inside:          1 byte kind + payload: 'J' JSON for the page, 'F' JPEG frame, 'P' keepalive,
//                    'B' / 'C' / 'E' a file (begin, piece, end), 'K' the file arrived (or why not).
// Everything here runs on the main queue (connections are started on it), like the rest of the link.

import Foundation
import Network
import CryptoKit
import QuartzCore

final class FastConn {
    static let serviceType = "_stand-fast._tcp"     // must be in NSBonjourServices
    static let maxFrame = 64 * 1024 * 1024           // (a page of a score is a few megabytes)
    static let maxHandshakeFrame = 4096
    static let deadAfter: CFTimeInterval = 5         // nothing heard for this long: the other device is gone
    static let handshakeTimeout: CFTimeInterval = 5
    private static let pieceSize = 256 * 1024
    private static let window = 2 * 1024 * 1024      // file bytes handed to the network ahead of what it has taken

    static func params() -> NWParameters {
        let tcp = NWProtocolTCP.Options()
        tcp.noDelay = true
        tcp.enableKeepalive = true; tcp.keepaliveIdle = 2; tcp.keepaliveInterval = 1; tcp.keepaliveCount = 3
        tcp.connectionTimeout = 4
        let p = NWParameters(tls: nil, tcp: tcp)
        p.includePeerToPeer = true
        return p
    }
    // the name a device advertises: not its id, only a short hash of it (linked devices know the id)
    static func serviceName(_ deviceId: String) -> String {
        let h = SHA256.hash(data: Data(("stand-fast|" + deviceId).utf8))
        return "stand-" + h.prefix(8).map { String(format: "%02x", $0) }.joined()
    }

    let conn: NWConnection
    let dialed: Bool
    let myId: String
    let created = CACurrentMediaTime()
    var target: String?                               // (dialled: the device it is meant to reach)
    private let myName: String, myKind: String
    private let keyFor: (String) -> String?
    private let inDir: URL
    private(set) var theirId: String?
    private(set) var theirName = ""
    private(set) var theirKind = ""
    private(set) var verified = false
    private(set) var closed = false
    private(set) var retired = false
    private(set) var verifiedAt: CFTimeInterval = 0
    private var lastHeard = CACurrentMediaTime()
    private var notViableSince: CFTimeInterval?
    private var myNonce: Data
    private var theirNonce: Data?
    private var key: String?
    private var sendKey: SymmetricKey?, recvKey: SymmetricKey?
    private var sendCtr: UInt64 = 0, recvCtr: UInt64 = 0
    private var buf = Data(), off = 0
    private(set) var pendingBytes = 0

    var onVerified: ((FastConn) -> Void)?
    var onMessage: ((FastConn, UInt8, Data) -> Void)?
    var onClosed: ((FastConn, String) -> Void)?
    var onFileProgress: ((FastConn, String, Double) -> Void)?           // a file coming in
    var onFile: ((FastConn, [String: Any], URL?, String?) -> Void)?      // it arrived (moved into inDir), or failed

    init(_ conn: NWConnection, dialed: Bool, myId: String, myName: String, myKind: String, inDir: URL, keyFor: @escaping (String) -> String?) {
        self.conn = conn; self.dialed = dialed; self.myId = myId; self.myName = myName; self.myKind = myKind
        self.inDir = inDir; self.keyFor = keyFor
        var b = [UInt8](repeating: 0, count: 32)
        if SecRandomCopyBytes(kSecRandomDefault, b.count, &b) != errSecSuccess { b = (0..<32).map { _ in UInt8.random(in: 0...255) } }
        myNonce = Data(b)
    }

    func start() {
        conn.stateUpdateHandler = { [weak self] st in
            guard let self = self, !self.closed else { return }
            switch st {
            case .ready:
                self.sendRaw(UInt8(ascii: "H"), ["v": 1, "d": self.myId, "n": self.myNonce.base64EncodedString(), "nm": self.myName, "k": self.myKind])
                self.receive()
            case .waiting(let e): self.close("waiting: \(e)")   // (no way there right now: tried again soon, maybe another way)
            case .failed(let e): self.close("failed: \(e)")
            case .cancelled: self.close("cancelled")
            default: break
            }
        }
        conn.viabilityUpdateHandler = { [weak self] ok in
            guard let self = self else { return }
            self.notViableSince = ok ? nil : (self.notViableSince ?? CACurrentMediaTime())
        }
        conn.start(queue: .main)
    }

    // every second from the owner: keepalive, and a dead or stuck connection let go
    func tick(_ now: CFTimeInterval, stalled: Bool) {
        if closed { return }
        // (this thread was busy for a while: what arrived meanwhile is still waiting to be read)
        if stalled { lastHeard = now; return }
        if !verified { if now - created > Self.handshakeTimeout { close("handshake took too long") }; return }
        if now - lastHeard > Self.deadAfter { close("nothing heard for \(Int(Self.deadAfter)) s"); return }
        if let nv = notViableSince, now - nv > 2 { close("the way there was lost"); return }
        send(Data([UInt8(ascii: "P")]))
    }

    // A second connection to the same device won: this one takes nothing new, reads what is still
    // on its way, and closes a moment later.
    func retire() {
        if retired || closed { return }
        retired = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in self?.close("a newer connection is used") }
    }

    func close(_ why: String) {
        if closed { return }
        closed = true
        conn.stateUpdateHandler = nil; conn.viabilityUpdateHandler = nil
        conn.cancel()
        for f in outQ { try? f.handle?.close(); f.done("The connection was lost.") }
        outQ.removeAll()
        for (_, f) in inFiles { try? f.handle.close(); try? FileManager.default.removeItem(at: f.url); onFile?(self, f.meta, nil, "The connection was lost.") }
        inFiles.removeAll()
        let cb = onClosed
        onVerified = nil; onMessage = nil; onClosed = nil; onFileProgress = nil; onFile = nil
        cb?(self, why)
    }

    // MARK: sending

    private func frame(_ body: Data) -> Data {
        var n = UInt32(body.count).bigEndian
        var d = Data(bytes: &n, count: 4); d.append(body); return d
    }
    private func write(_ d: Data) {
        pendingBytes += d.count
        let n = d.count
        conn.send(content: d, completion: .contentProcessed { [weak self] err in
            guard let self = self, !self.closed else { return }
            self.pendingBytes -= n
            if let e = err { self.close("send: \(e)"); return }
            self.pumpFiles()
        })
    }
    private func sendRaw(_ type: UInt8, _ obj: [String: Any]) {
        guard let json = try? JSONSerialization.data(withJSONObject: obj) else { return }
        var b = Data([type]); b.append(json)
        write(frame(b))
    }
    private static func nonce(_ c: UInt64) -> ChaChaPoly.Nonce {
        var be = c.bigEndian
        var d = Data(count: 4); d.append(Data(bytes: &be, count: 8))
        return try! ChaChaPoly.Nonce(data: d)   // (12 bytes: always valid)
    }
    // plain: the kind byte, then the payload
    @discardableResult func send(_ plain: Data) -> Bool {
        guard verified, !closed, !retired, let k = sendKey, !plain.isEmpty else { return false }
        guard let box = try? ChaChaPoly.seal(plain, using: k, nonce: Self.nonce(sendCtr)) else { close("seal"); return false }
        sendCtr += 1
        var body = Data(box.ciphertext); body.append(box.tag)
        write(frame(body))
        return true
    }
    func send(_ kind: UInt8, json obj: [String: Any]) {
        guard let json = try? JSONSerialization.data(withJSONObject: obj) else { return }
        var d = Data([kind]); d.append(json); send(d)
    }

    // MARK: receiving

    private func receive() {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 1 << 20) { [weak self] data, _, complete, error in
            guard let self = self, !self.closed else { return }
            if let d = data, !d.isEmpty {
                self.lastHeard = CACurrentMediaTime()
                self.buf.append(d)
                self.parse()
                if self.closed { return }
            }
            if complete { self.close("closed by the other device"); return }
            if let e = error { self.close("receive: \(e)"); return }
            self.receive()
        }
    }
    private func parse() {
        while !closed {
            let avail = buf.count - off
            if avail < 4 { break }
            let s = buf.startIndex + off
            let len = Int(buf[s]) << 24 | Int(buf[s + 1]) << 16 | Int(buf[s + 2]) << 8 | Int(buf[s + 3])
            let cap = verified ? Self.maxFrame : Self.maxHandshakeFrame
            if len == 0 || len > cap { close("a frame of the wrong size"); return }
            if avail < 4 + len { break }
            let body = buf.subdata(in: (s + 4)..<(s + 4 + len))
            off += 4 + len
            handleFrame(body)
        }
        if closed { return }
        if off >= buf.count { buf = Data(); off = 0 }
        else if off > (1 << 20) { buf = buf.subdata(in: (buf.startIndex + off)..<buf.endIndex); off = 0 }
    }
    private func mac(_ key: String, _ msg: String) -> Data {
        Data(HMAC<SHA256>.authenticationCode(for: Data(msg.utf8), using: SymmetricKey(data: Data(key.utf8))))
    }
    private func handleFrame(_ body: Data) {
        if !verified {
            guard let type = body.first,
                  let m = (try? JSONSerialization.jsonObject(with: body.dropFirst())) as? [String: Any] else { close("not a Stand hello"); return }
            if type == UInt8(ascii: "H") {
                guard theirId == nil, let d = m["d"] as? String, !d.isEmpty, d.count < 100, d != myId,
                      let ns = m["n"] as? String, let n = Data(base64Encoded: ns), n.count == 32 else { close("a wrong hello"); return }
                if let t = target, t != d { close("another device answered"); return }
                guard let k = keyFor(d) else { close("not linked"); return }
                theirId = d; theirNonce = n; key = k
                theirName = String(((m["nm"] as? String) ?? "Stand").prefix(50)); theirKind = (m["k"] as? String) ?? ""
                // the keys of this connection: from the pair's key and both random numbers
                let ids = [myId, d].sorted()
                let first = ids[0] == myId ? myNonce : n, second = ids[0] == myId ? n : myNonce
                var salt = first; salt.append(second)
                let ikm = SymmetricKey(data: Data(k.utf8))
                sendKey = HKDF<SHA256>.deriveKey(inputKeyMaterial: ikm, salt: salt, info: Data(("stand-fast-1|key|" + myId).utf8), outputByteCount: 32)
                recvKey = HKDF<SHA256>.deriveKey(inputKeyMaterial: ikm, salt: salt, info: Data(("stand-fast-1|key|" + d).utf8), outputByteCount: 32)
                let proof = mac(k, "stand-fast-1|" + n.base64EncodedString() + "|" + myNonce.base64EncodedString() + "|" + myId)
                sendRaw(UInt8(ascii: "R"), ["m": proof.base64EncodedString()])
            } else if type == UInt8(ascii: "R") {
                guard let d = theirId, let k = key, let n = theirNonce, let ms = m["m"] as? String, let got = Data(base64Encoded: ms) else { close("a proof out of turn"); return }
                let msg = "stand-fast-1|" + myNonce.base64EncodedString() + "|" + n.base64EncodedString() + "|" + d
                guard HMAC<SHA256>.isValidAuthenticationCode(got, authenticating: Data(msg.utf8), using: SymmetricKey(data: Data(k.utf8))) else { close("proof did not match"); return }
                verified = true; verifiedAt = CACurrentMediaTime()
                onVerified?(self)
            } else { close("not a Stand hello") }
            return
        }
        guard let k = recvKey, body.count > 16,
              let box = try? ChaChaPoly.SealedBox(nonce: Self.nonce(recvCtr), ciphertext: body.prefix(body.count - 16), tag: body.suffix(16)),
              let plain = try? ChaChaPoly.open(box, using: k), let kind = plain.first else { close("a frame that did not open"); return }
        recvCtr += 1
        let payload = plain.dropFirst()
        switch kind {
        case UInt8(ascii: "P"): break
        case UInt8(ascii: "B"), UInt8(ascii: "C"), UInt8(ascii: "E"): fileIn(kind, Data(payload))
        case UInt8(ascii: "K"): fileAck(Data(payload))
        default: onMessage?(self, kind, Data(payload))
        }
    }

    // MARK: files out (one after the other)

    private final class OutFile {
        let id: String; let url: URL; let size: Int; let begin: [String: Any]
        var handle: FileHandle?; var sent = 0; var ended = false
        let progress: (Double) -> Void; let done: (String?) -> Void
        init(id: String, url: URL, size: Int, begin: [String: Any], handle: FileHandle, progress: @escaping (Double) -> Void, done: @escaping (String?) -> Void) {
            self.id = id; self.url = url; self.size = size; self.begin = begin; self.handle = handle; self.progress = progress; self.done = done
        }
    }
    private var outQ: [OutFile] = []
    var sendingFiles: Bool { !outQ.isEmpty }

    // name: the file's description as JSON (the same as the resource name over MultipeerConnectivity)
    func sendFile(id: String, url: URL, name: String, progress: @escaping (Double) -> Void, done: @escaping (String?) -> Void) {
        guard verified, !closed, !retired, let h = try? FileHandle(forReadingFrom: url) else { done("The file could not be sent."); return }
        let size = (try? FileManager.default.attributesOfItem(atPath: url.path)[.size] as? NSNumber)?.intValue ?? 0
        outQ.append(OutFile(id: id, url: url, size: size, begin: ["id": id, "size": size, "name": name], handle: h, progress: progress, done: done))
        if outQ.count == 1 { send(UInt8(ascii: "B"), json: outQ[0].begin) }
        pumpFiles()
    }
    private func pumpFiles() {
        guard verified, !closed, let f = outQ.first, !f.ended, let h = f.handle else { return }
        let idb = Data(f.id.utf8)
        while pendingBytes < Self.window {
            let piece: Data
            do { piece = try h.read(upToCount: Self.pieceSize) ?? Data() } catch {
                outQ.removeFirst(); try? h.close(); f.handle = nil
                f.done("The file could not be read.")
                return
            }
            if piece.isEmpty {
                f.ended = true; try? h.close(); f.handle = nil
                send(UInt8(ascii: "E"), json: ["id": f.id])
                return
            }
            var d = Data([UInt8(ascii: "C"), UInt8(idb.count)]); d.append(idb); d.append(piece)
            if !send(d) { return }
            f.sent += piece.count
            if f.size > 0 { f.progress(min(0.99, Double(f.sent) / Double(f.size))) }
        }
    }
    private func fileAck(_ payload: Data) {
        guard let m = (try? JSONSerialization.jsonObject(with: payload)) as? [String: Any], let id = m["id"] as? String,
              let i = outQ.firstIndex(where: { $0.id == id }) else { return }
        let f = outQ.remove(at: i)
        try? f.handle?.close()
        if let e = m["err"] as? String { f.done(e) } else { f.progress(1); f.done(nil) }
        if i == 0, let next = outQ.first { send(UInt8(ascii: "B"), json: next.begin); pumpFiles() }
    }

    // MARK: files in

    private struct InFile { let url: URL; let handle: FileHandle; let meta: [String: Any]; let size: Int; var got: Int; var lastF: Double; var lastT: CFTimeInterval }
    private var inFiles = [String: InFile]()
    private static func safeId(_ s: String) -> String { String(s.filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }.prefix(64)) }

    private func fileIn(_ kind: UInt8, _ p: Data) {
        if kind == UInt8(ascii: "C") {
            guard p.count >= 1 else { return }
            let n = Int(p[p.startIndex])
            guard p.count >= 1 + n, let id = String(data: p.subdata(in: (p.startIndex + 1)..<(p.startIndex + 1 + n)), encoding: .utf8),
                  var f = inFiles[id] else { return }
            let piece = p.subdata(in: (p.startIndex + 1 + n)..<p.endIndex)
            do { try f.handle.write(contentsOf: piece) } catch {
                // (a full disk: this file stops with a word, the link goes on)
                try? f.handle.close(); try? FileManager.default.removeItem(at: f.url); inFiles.removeValue(forKey: id)
                let err = "There is not enough space on the receiving device."
                send(UInt8(ascii: "K"), json: ["id": id, "err": err])
                onFile?(self, f.meta, nil, err)
                return
            }
            f.got += piece.count
            let fr = f.size > 0 ? min(1, Double(f.got) / Double(f.size)) : 0, t = CACurrentMediaTime()
            if fr - f.lastF >= 0.01 && t - f.lastT >= 0.1 { f.lastF = fr; f.lastT = t; inFiles[id] = f; onFileProgress?(self, id, fr) } else { inFiles[id] = f }
            return
        }
        guard let m = (try? JSONSerialization.jsonObject(with: p)) as? [String: Any], let id = m["id"] as? String, id == Self.safeId(id), !id.isEmpty else { return }
        if kind == UInt8(ascii: "B") {
            if let old = inFiles.removeValue(forKey: id) { try? old.handle.close(); try? FileManager.default.removeItem(at: old.url) }
            let meta = (m["name"] as? String).flatMap { (try? JSONSerialization.jsonObject(with: Data($0.utf8))) as? [String: Any] } ?? [:]
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("fin-" + id + ".part")
            FileManager.default.createFile(atPath: url.path, contents: nil)
            guard let h = try? FileHandle(forWritingTo: url) else { send(UInt8(ascii: "K"), json: ["id": id, "err": "The file could not be received."]); return }
            inFiles[id] = InFile(url: url, handle: h, meta: meta, size: (m["size"] as? Int) ?? 0, got: 0, lastF: -1, lastT: 0)
            onFileProgress?(self, id, 0)
        } else if kind == UInt8(ascii: "E") {
            guard let f = inFiles.removeValue(forKey: id) else { return }
            try? f.handle.close()
            var meta = f.meta
            let ext = ((meta["ext"] as? String) ?? "mp4").filter { $0.isASCII && ($0.isLetter || $0.isNumber) }
            let dest = inDir.appendingPathComponent("link-" + id + "." + (ext.isEmpty ? "mp4" : ext))
            try? FileManager.default.removeItem(at: dest)
            do { try FileManager.default.moveItem(at: f.url, to: dest) } catch {
                try? FileManager.default.removeItem(at: f.url)
                send(UInt8(ascii: "K"), json: ["id": id, "err": error.localizedDescription])
                onFile?(self, meta, nil, error.localizedDescription)
                return
            }
            meta["size"] = f.got
            send(UInt8(ascii: "K"), json: ["id": id])
            onFile?(self, meta, dest, nil)
        }
    }
}

// MARK: - A self-test of the fast lane, inside the app (simulator test runs with -standSelfTest)
// Two ends in this one app over the loopback: they prove the same key, exchange messages (a small
// one, one of 3 MB, a picture) and a 1.3 MB file, and stay connected through a few idle seconds;
// an end with the wrong key must be turned away.

enum FastSelfTest {
    private static var hold: [AnyObject] = []
    private static var timer: Timer?

    static func run(_ report: @escaping (Bool, String) -> Void) {
        var finished = false
        var stage = "listening"
        var notes: [String] = []
        var conns: [FastConn] = []
        let t0 = CACurrentMediaTime()
        let dirA = FileManager.default.temporaryDirectory.appendingPathComponent("fasttest-a", isDirectory: true)
        let dirB = FileManager.default.temporaryDirectory.appendingPathComponent("fasttest-b", isDirectory: true)
        for d in [dirA, dirB] { try? FileManager.default.removeItem(at: d); try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true) }
        var kb = [UInt8](repeating: 0, count: 32); _ = SecRandomCopyBytes(kSecRandomDefault, 32, &kb)
        let key = Data(kb).base64EncodedString()
        let idA = "TEST-A-" + UUID().uuidString, idB = "TEST-B-" + UUID().uuidString
        var listener: NWListener?
        func finish(_ ok: Bool, _ detail: String) {
            if finished { return }
            finished = true
            timer?.invalidate(); timer = nil
            for c in conns { c.close("test over") }
            listener?.newConnectionHandler = nil; listener?.stateUpdateHandler = nil; listener?.cancel()
            for d in [dirA, dirB] { try? FileManager.default.removeItem(at: d) }
            let ms = Int((CACurrentMediaTime() - t0) * 1000)
            report(ok, ok ? detail + " (\(ms) ms)" : "at \(stage): \(detail)")
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 30) { finish(false, "took more than 30 s") }
        var last = CACurrentMediaTime()
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in
            let now = CACurrentMediaTime(); let stalled = now - last > 2.5; last = now
            for c in conns { c.tick(now, stalled: stalled) }
        }

        // the data: a 3 MB message, a 1.3 MB file
        let big = String(repeating: "Stand-", count: 3 * 1024 * 1024 / 6)
        var fb = [UInt8](repeating: 0, count: 1_300_000); _ = SecRandomCopyBytes(kSecRandomDefault, fb.count, &fb)
        let fileData = Data(fb)
        let src = dirA.appendingPathComponent("out-test.mp4")
        do { try fileData.write(to: src) } catch { finish(false, "could not write the test file"); return }

        var gotA: [String] = [], gotB: [String] = [], frameOk = false, fileOk = false, sentOk = false, progressIn = 0
        var a: FastConn?, b: FastConn?
        var verifiedCount = 0
        func step() {
            guard !finished, let a = a, let b = b else { return }
            if stage == "proving", verifiedCount == 2 {
                stage = "messages"
                notes.append("proved in \(Int((CACurrentMediaTime() - t0) * 1000)) ms")
                a.send(Data(("J" + "{\"hello\":\"from A\"}").utf8))
                b.send(Data(("J" + "{\"hello\":\"from B\"}").utf8))
                a.send(Data(("J" + big).utf8))
                var f = Data([UInt8(ascii: "F")]); f.append(Data(repeating: 0xFF, count: 40_000)); a.send(f)
            }
            if stage == "messages", gotB.count == 2, gotA.count == 1, frameOk {
                guard gotB[0] == "{\"hello\":\"from A\"}", gotB[1] == big, gotA[0] == "{\"hello\":\"from B\"}" else { finish(false, "messages arrived changed"); return }
                stage = "file"
                a.sendFile(id: "test1", url: src, name: "{\"id\":\"test1\",\"ext\":\"mp4\",\"kind\":\"test\"}", progress: { _ in }, done: { err in
                    if let e = err { finish(false, "sender: " + e); return }
                    sentOk = true; step()
                })
            }
            if stage == "file", fileOk, sentOk {
                stage = "idle"
                // (a few seconds with nothing to say: the keepalive holds it)
                DispatchQueue.main.asyncAfter(deadline: .now() + 3.5) {
                    guard !finished else { return }
                    if a.closed || b.closed { finish(false, "the connection did not stay open while idle"); return }
                    stage = "wrong key"
                    wrongKey()
                }
            }
        }
        func wrongKey() {
            guard let port = listener?.port else { finish(false, "no port"); return }
            let c = NWConnection(host: "127.0.0.1", port: port, using: FastConn.params())
            let bad = FastConn(c, dialed: true, myId: idA, myName: "Stand test", myKind: "iPhone", inDir: dirA, keyFor: { $0 == idB ? "not-the-key" : nil })
            bad.target = idB
            conns.append(bad)
            var turnedAway = false
            bad.onVerified = { _ in finish(false, "a wrong key was let in") }
            bad.onClosed = { _, _ in turnedAway = true }
            bad.start()
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
                guard !finished else { return }
                if !turnedAway && !bad.closed { finish(false, "a wrong key was not turned away") ; return }
                notes.append("wrong key turned away")
                finish(true, "messages, 3 MB message, picture, 1.3 MB file (\(progressIn) progress), idle 3.5 s; " + notes.joined(separator: ", "))
            }
        }

        do { listener = try NWListener(using: FastConn.params(), on: .any) } catch { finish(false, "no listener: \(error)"); return }
        guard let l = listener else { return }
        hold.append(l)
        l.newConnectionHandler = { nc in
            // (the wrong-key test also lands here: it is given the right key, and must fail the proof)
            let c = FastConn(nc, dialed: false, myId: idB, myName: "Stand test", myKind: "iPad", inDir: dirB, keyFor: { $0 == idA ? key : nil })
            conns.append(c)
            if b == nil { b = c }
            c.onVerified = { cc in if cc === b { verifiedCount += 1; step() } else { finish(false, "a wrong key was let in (listener)") } }
            c.onMessage = { _, kind, p in
                if kind == UInt8(ascii: "J"), let s = String(data: p, encoding: .utf8) { gotB.append(s); step() }
                else if kind == UInt8(ascii: "F") { frameOk = p.count == 40_000; step() }
            }
            c.onFileProgress = { _, _, _ in progressIn += 1 }
            c.onFile = { _, meta, url, err in
                guard let url = url, err == nil else { finish(false, "receiver: " + (err ?? "no file")); return }
                let d = (try? Data(contentsOf: url)) ?? Data()
                guard d == fileData, (meta["kind"] as? String) == "test", (meta["size"] as? Int) == fileData.count else { finish(false, "the file arrived changed (\(d.count) bytes)"); return }
                fileOk = true; step()
            }
            c.onClosed = { cc, why in if cc === b && !finished && stage != "wrong key" { finish(false, "listener end closed: " + why) } }
            c.start()
        }
        l.stateUpdateHandler = { st in
            switch st {
            case .ready:
                guard a == nil, let port = l.port else { return }
                stage = "proving"
                let c = NWConnection(host: "127.0.0.1", port: port, using: FastConn.params())
                let fa = FastConn(c, dialed: true, myId: idA, myName: "Stand test", myKind: "iPhone", inDir: dirA, keyFor: { $0 == idB ? key : nil })
                fa.target = idB
                a = fa; conns.append(fa)
                fa.onVerified = { _ in verifiedCount += 1; step() }
                fa.onMessage = { _, kind, p in if kind == UInt8(ascii: "J"), let s = String(data: p, encoding: .utf8) { gotA.append(s); step() } }
                fa.onClosed = { _, why in if !finished && stage != "wrong key" { finish(false, "dialling end closed: " + why) } }
                fa.start()
            case .failed(let e): finish(false, "listener failed: \(e)")
            default: break
            }
        }
        l.start(queue: .main)
    }

    // Bonjour: a listener advertised as a linked device's would be, found by a browser of this app
    static func bonjour(_ report: @escaping (Bool, String) -> Void) {
        let t0 = CACurrentMediaTime()
        let name = FastConn.serviceName("TEST-" + UUID().uuidString)
        var done = false
        guard let l = try? NWListener(using: FastConn.params()) else { report(false, "no listener"); return }
        l.service = NWListener.Service(name: name, type: FastConn.serviceType)
        l.newConnectionHandler = { $0.cancel() }
        let bp = NWParameters(); bp.includePeerToPeer = true
        let br = NWBrowser(for: .bonjour(type: FastConn.serviceType, domain: nil), using: bp)
        hold.append(l); hold.append(br)
        func end(_ ok: Bool, _ s: String) {
            if done { return }; done = true
            br.browseResultsChangedHandler = nil; br.stateUpdateHandler = nil; br.cancel()
            l.newConnectionHandler = nil; l.stateUpdateHandler = nil; l.cancel()
            report(ok, s)
        }
        br.browseResultsChangedHandler = { results, _ in
            for r in results { if case .service(let n, _, _, _) = r.endpoint, n.hasPrefix(name) { end(true, "found in \(Int((CACurrentMediaTime() - t0) * 1000)) ms") } }
        }
        br.stateUpdateHandler = { st in if case .failed(let e) = st { end(false, "browser: \(e)") } }
        l.stateUpdateHandler = { st in
            if case .ready = st { br.start(queue: .main) }
            if case .failed(let e) = st { end(false, "listener: \(e)") }
        }
        l.start(queue: .main)
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) { end(false, "not found in 15 s") }
    }
}
