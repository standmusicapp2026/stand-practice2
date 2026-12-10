import UIKit
import WebKit
import AVFoundation
import ARKit
import CoreMotion
import Vision
import CoreImage
import ImageIO
import Photos

// Stand for iPad: a native shell around the web app in ../www.
// The page is served from the app bundle through a custom URL scheme (stand://app/)
// so ES modules, workers, IndexedDB, microphone and camera all work offline.
// Native extras: catching PDFs while browsing IMSLP, "Open in Stand" from Files,
// the document scanner, and turning pages by winking (face tracking).

let incomingDir: URL = {
    let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("Incoming", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
}()

// Videos brought into Recordings (any size): kept here as files, played and used straight from
// here (/__media/…), never copied into the page's own storage (a big video there failed or used all
// the memory). Part of the app's data: kept in the iPad's backup.
let mediaDir: URL = {
    let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Media", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
}()

// Set from the page: nil follows the iPad, .landscape keeps the app sideways.
var orientationLock: UIInterfaceOrientationMask? = nil

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        configureAudioSession()
        StandDiagnostics.shared.start()
        StandLog.write("app started \(Bundle.main.infoDictionary?["CFBundleShortVersionString"] ?? "") (\(Bundle.main.infoDictionary?["CFBundleVersion"] ?? ""))")
        StandRunWatch.start()
        UIApplication.shared.isIdleTimerDisabled = true   // the screen stays on while you practise
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = WebViewController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }

    private func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        // Plays through the speaker even with the silent switch on, and allows recording.
        try? session.setCategory(.playAndRecord, mode: .default,
                                 options: [.defaultToSpeaker, .allowBluetoothA2DP, .allowAirPlay, .mixWithOthers])
        try? session.setActive(true)
        standPreferBuiltInMicrophone()
        // Bluetooth headphones or a speaker can take over the microphone when they connect;
        // put the iPad microphone back every time the audio route changes.
        // The web view sets the kind of sound itself (playback, or play-and-record while the
        // microphone listens), and each change, like each Bluetooth device that comes or goes,
        // undoes the choices made here: they are made again after every change of route.
        NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { note in
            let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt ?? 0
            if AVAudioSession.RouteChangeReason(rawValue: raw) == .override { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { standApplyRoute() }
        }
    }


    // "Open in Stand" from Files, Mail or Safari downloads.
    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        (window?.rootViewController as? WebViewController)?.receive(fileAt: url)
        return true
    }

    func application(_ application: UIApplication,
                     supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        return .all
    }
}

// Serves files from the bundled "www" folder, and incoming files from the cache folder.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: URL = Bundle.main.resourceURL!.appendingPathComponent("www", isDirectory: true)

    private static let types: [String: String] = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8", "json": "application/json", "webmanifest": "application/manifest+json",
        "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "heic": "image/heic", "svg": "image/svg+xml", "pdf": "application/pdf",
        "bcmap": "application/octet-stream", "pfb": "application/octet-stream", "ttf": "font/ttf", "otf": "font/otf",
        "woff2": "font/woff2", "wasm": "application/wasm",
        "mov": "video/quicktime", "mp4": "video/mp4", "m4a": "audio/mp4", "wav": "audio/wav",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let base: URL
        let rel: String
        if path.hasPrefix("/__incoming/") {
            base = incomingDir; rel = String(path.dropFirst("/__incoming/".count))
        } else if path.hasPrefix("/__media/") {
            base = mediaDir; rel = String(path.dropFirst("/__media/".count))
        } else if path.hasPrefix("/__picked/"), let picked = standPickedFolder {
            // a folder chosen to bring scores from another app (StandFolderImport.swift)
            base = picked; rel = String(path.dropFirst("/__picked/".count))
        } else if path.hasPrefix("/__picked/"), !standPickedRoots.isEmpty {
            // several folders chosen at once: the first part names which one
            let r = String(path.dropFirst("/__picked/".count))
            let first = String(r.split(separator: "/", maxSplits: 1).first ?? "")
            // (a name not chosen: answered "not found" below)
            if r.contains("/") == false, let loose = standPickedRoots[""] {
                // (files chosen together with folders: they sit at the top, with no folder name)
                base = loose; rel = r
            } else {
                let picked = standPickedRoots[first] ?? documentsDir.appendingPathComponent("__none", isDirectory: true)
                base = picked; rel = String(r.dropFirst(first.count)).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            }
        } else if path.hasPrefix("/__docs/") {
            // the backup kept in Files › Stand › Backup, read back to bring the library back (only there)
            base = documentsDir.appendingPathComponent("Backup", isDirectory: true); rel = String(path.dropFirst("/__docs/".count))
        } else {
            base = root; rel = String(path.dropFirst())
        }
        let file = base.appendingPathComponent(rel).standardizedFileURL
        guard file.path.hasPrefix(base.standardizedFileURL.path),
              let size = (try? FileManager.default.attributesOfItem(atPath: file.path))?[.size] as? NSNumber,
              let handle = try? FileHandle(forReadingFrom: file) else {
            let notFound = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/plain"])!
            task.didReceive(notFound)
            task.didReceive(Data())
            task.didFinish()
            return
        }
        let mime = Self.types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let total = size.int64Value
        // A part of the file when the page asks for one (a video plays by asking for the parts it needs:
        // a long one starts at once and can be moved anywhere, without the whole file read first)
        var first: Int64 = 0, last: Int64 = total - 1, partial = false
        if let r = task.request.value(forHTTPHeaderField: "Range"), r.lowercased().hasPrefix("bytes="), total > 0 {
            let spec = r.dropFirst(6).split(separator: ",").first.map(String.init) ?? ""
            let parts = spec.split(separator: "-", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: .whitespaces) }
            if parts.count == 2 {
                if parts[0].isEmpty, let n = Int64(parts[1]) { first = max(0, total - n) }
                else if let a = Int64(parts[0]) { first = a; if let b = Int64(parts[1]) { last = min(b, total - 1) } }
                partial = true
            }
            if first > last || first >= total {
                try? handle.close()
                let bad = HTTPURLResponse(url: url, statusCode: 416, httpVersion: "HTTP/1.1", headerFields: ["Content-Range": "bytes */\(total)"])!
                task.didReceive(bad); task.didReceive(Data()); task.didFinish()
                return
            }
        }
        let length = max(0, last - first + 1)
        var headers = [
            "Content-Type": mime,
            "Content-Length": String(length),
            "Accept-Ranges": "bytes",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-cache",
        ]
        if partial { headers["Content-Range"] = "bytes \(first)-\(last)/\(total)" }
        let response = HTTPURLResponse(url: url, statusCode: partial ? 206 : 200, httpVersion: "HTTP/1.1", headerFields: headers)!
        task.didReceive(response)
        if first > 0 { try? handle.seek(toOffset: UInt64(first)) }
        // small files (the app's own): at once; big ones (videos): read away from the main thread, in
        // pieces, so a long video never has to fit in memory and never holds the app up
        if length <= 4 << 20 {
            var left = length
            while left > 0 {
                let chunk = autoreleasepool { handle.readData(ofLength: Int(min(left, 1 << 20))) }
                if chunk.isEmpty { break }
                left -= Int64(chunk.count)
                task.didReceive(chunk)
            }
            try? handle.close()
            task.didFinish()
            return
        }
        let key = ObjectIdentifier(task)
        live.insert(key)
        Self.reader.async { [weak self] in
            var left = length
            while left > 0 {
                let chunk = autoreleasepool { handle.readData(ofLength: Int(min(left, 1 << 20))) }
                if chunk.isEmpty { break }
                left -= Int64(chunk.count)
                var going = true
                DispatchQueue.main.sync {
                    guard let self = self, self.live.contains(key) else { going = false; return }
                    task.didReceive(chunk)
                }
                if !going { break }
            }
            try? handle.close()
            DispatchQueue.main.async {
                guard let self = self, self.live.remove(key) != nil else { return }
                task.didFinish()
            }
        }
    }
    private static let reader = DispatchQueue(label: "stand.files", qos: .userInitiated, attributes: .concurrent)
    private var live = Set<ObjectIdentifier>()

    // (the page no longer wants it — a video moved to another place, or closed: the reading stops)
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }
}

final class WebViewController: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler, UIPencilInteractionDelegate {
    private var webView: WKWebView!
    private var media: StandMediaFloat?
    private var music: StandMusicPlay?             // Apple Music played here (StandMusicPlay.swift)
    /// keeps the page from sliding sideways (see below)
    private var sideLock: NSKeyValueObservation?
    private var pageReady = false
    private var pending: [[String: Any]] = []
    private let face = FaceTurner()
    private let tapper = StandTapper()
    private let hold = HoldSensor()
    private let video = NativeVideo()
    private let files = StandFiles()
    private let tickGen = UISelectionFeedbackGenerator()

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: "stand")
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.javaScriptCanOpenWindowsAutomatically = true
        for name in ["standShare", "standOpen", "standDone", "standFace", "standTap", "standScan", "standVideo", "standAudio", "standRecognize", "standOrientation", "standSave", "standBusy", "standDiag", "standAwake", "standPickFolder", "standMotion", "standVideoIn", "standVideoOut", "standMedia", "standCutout", "standTick"] {
            config.userContentController.add(self, name: name)
        }
        let caps = "window.standCaps = { native: true, face: \(FaceTurner.supported), tap: \(StandTapper.supported), scan: \(PageScanner.available), appleScan: \(StandAppleScan.supported), video: true, pencil: true, audio: true, files: 4, folders: 1, busy: 1, recover: 1, memory: 1, videoIn: 1, videoOut: 1, videoOver: 1, media: 1, ytFind: 1, amFind: 1, openApp: 1, music: 1, pickFiles: 1, pickAny: 1, pickStart: 1, recMedia: 1, cutout: \(SubjectCutter.available), version: '\(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "")', build: '\(Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "")', selfTest: \(ProcessInfo.processInfo.arguments.contains("-standSelfTest")) };"
        config.userContentController.addUserScript(WKUserScript(source: caps, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.websiteDataStore = .default()

        webView = WKWebView(frame: .zero, configuration: config)
        // the direct iPhone–iPad link: messages, live picture and files (StandNativeExtras.swift)
        StandNativeExtras.shared.install(on: webView)
        // sending scores and videos to someone else's Stand nearby, when they accept (StandNearbyShare.swift)
        StandNearbyShare.shared.install(on: webView)
        webView.uiDelegate = self
        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        // Stand fits the screen exactly: the page itself never slides sideways, even when something
        // waiting off to the side (a closed panel) makes it a little wider on some iPad
        webView.scrollView.alwaysBounceHorizontal = false
        webView.scrollView.showsHorizontalScrollIndicator = false
        sideLock = webView.scrollView.observe(\.contentOffset, options: [.new]) { sv, _ in
            if sv.contentOffset.x != 0 { sv.contentOffset = CGPoint(x: 0, y: sv.contentOffset.y) }
        }
        webView.isOpaque = false
        // the colour of the launch screen and of Stand's own background (light and dark): no white flash
        // between the launch screen and the first picture of the page
        let launchBG = UIColor(named: "LaunchBackground") ?? .systemBackground
        webView.backgroundColor = launchBG
        webView.scrollView.backgroundColor = launchBG
        #if DEBUG
        if #available(iOS 16.4, *) { webView.isInspectable = true }   // (only in test builds)
        #endif
        view = webView

        face.onEvent = { [weak self] event in self?.send("standFaceEvent", event) }
        tapper.onEvent = { [weak self] event in self?.send("standTapEvent", event) }
        video.onEvent = { [weak self] event in self?.send("standVideoEvent", event) }
        files.send = { [weak self] fn, payload in self?.send(fn, payload) }
        StandVideoKit.shared.send = { [weak self] fn, payload in self?.send(fn, payload) }
        // a big file (a long video) written in pieces, then shared as the small ones are
        files.share = { [weak self] url, to in
            guard let self = self else { return }
            if !to.isEmpty { self.shareTo(to, url) } else { self.presentShareSheet(url) }
        }
        // Apple Pencil double-tap: the eraser and back; squeeze (Pencil Pro): the tool wheel.
        let pencil = UIPencilInteraction()
        pencil.delegate = self
        webView.addInteraction(pencil)
    }

    // Double-tap: always the eraser and back to the tool you were using (the tool wheel is the
    // squeeze's, or a long press on the Pencil's button); nothing only when double-tap is turned off
    // in the iPad's settings (Settings > Apple Pencil).
    private func pencilTapped(at point: CGPoint?) {
        if UIPencilInteraction.preferredTapAction == .ignore { return }
        webView.evaluateJavaScript("window.standPencilTap && window.standPencilTap()", completionHandler: nil)
    }
    private func openWheel(at point: CGPoint?) {
        let at = point.map { "{x:\(Int($0.x)),y:\(Int($0.y))}" } ?? "null"
        webView.evaluateJavaScript("window.standPencilSqueeze && window.standPencilSqueeze(\(at))", completionHandler: nil)
    }
    func pencilInteractionDidTap(_ interaction: UIPencilInteraction) { pencilTapped(at: nil) }
    @available(iOS 17.5, *)
    func pencilInteraction(_ interaction: UIPencilInteraction, didReceiveTap tap: UIPencilInteraction.Tap) {
        pencilTapped(at: tap.hoverPose?.location)
    }
    // Squeeze (Apple Pencil Pro): the tool wheel opens where the Pencil is, unless the iPad is set
    // to switch to the eraser on a squeeze, or to nothing.
    @available(iOS 17.5, *)
    func pencilInteraction(_ interaction: UIPencilInteraction, didReceiveSqueeze squeeze: UIPencilInteraction.Squeeze) {
        guard squeeze.phase == .ended else { return }
        switch UIPencilInteraction.preferredSqueezeAction {
        case .ignore, .runSystemShortcut: return
        case .switchEraser, .switchPrevious: webView.evaluateJavaScript("window.standPencilTap && window.standPencilTap()", completionHandler: nil)
        default: openWheel(at: squeeze.hoverPose?.location)
        }
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: nil) { _ in self.video.orientationChanged(); self.media?.hostResized() }
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        // The page starts at once. The microphone and the camera are asked for the first time a tool
        // needs them (the tuner, a recording, the wink), not at the start: Apple asks for that, and the
        // question then says what it is for.
        webView.load(URLRequest(url: URL(string: "stand://app/index.html")!))
        cleanIncoming()
    }

    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { orientationLock ?? .all }

    // MARK: talking to the page
    private func presentShareSheet(_ url: URL) {
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let pop = sheet.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(sheet, animated: true)
    }
    private var docController: UIDocumentInteractionController?
    // A video for one app: kept in Photos (where every app can take it from), then that app opened.
    private func shareTo(_ app: String, _ file: URL) {
        let done: (Bool, String) -> Void = { [weak self] ok, how in
            DispatchQueue.main.async { self?.send("standShared", ["to": app, "ok": ok, "how": how]) }
        }
        if app == "whatsapp" {
            // (WhatsApp takes a video given to it directly)
            let wa = file.deletingPathExtension().appendingPathExtension("wam")
            try? FileManager.default.removeItem(at: wa); try? FileManager.default.copyItem(at: file, to: wa)
            let dc = UIDocumentInteractionController(url: wa); dc.uti = "net.whatsapp.movie"; docController = dc
            let ok = dc.presentOpenInMenu(from: CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1), in: view, animated: true)
            if !ok { presentShareSheet(file) }
            done(ok, ok ? "app" : "sheet")
            return
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                DispatchQueue.main.async { self.presentShareSheet(file) }; done(false, "sheet"); return
            }
            final class Box { var id = "" }
            let box = Box()
            PHPhotoLibrary.shared().performChanges({
                box.id = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: file)?.placeholderForCreatedAsset?.localIdentifier ?? ""
            }) { saved, _ in
                DispatchQueue.main.async {
                    guard saved else { self.presentShareSheet(file); done(false, "sheet"); return }
                    let id = box.id.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? box.id
                    let tries: [String]
                    switch app {
                    case "instagram": tries = ["instagram://library?LocalIdentifier=\(id)", "instagram://app"]
                    case "tiktok": tries = ["snssdk1233://", "tiktok://", "snssdk1128://"]
                    case "youtube": tries = ["youtube://", "vnd.youtube://"]
                    case "facebook": tries = ["fb://", "facebook://"]
                    default: tries = []
                    }
                    func next(_ i: Int) {
                        guard i < tries.count, let u = URL(string: tries[i]) else { self.presentShareSheet(file); done(true, "sheet"); return }
                        UIApplication.shared.open(u, options: [:]) { ok in if ok { done(true, "app") } else { next(i + 1) } }
                    }
                    next(0)
                }
            }
        }
    }
    private func send(_ function: String, _ payload: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.\(function) && window.\(function)(\(json))", completionHandler: nil)
    }
    private func deliver(_ msg: [String: Any]) {
        if pageReady { send("standIncoming", msg) } else { pending.append(msg) }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        pageReady = true
        let queued = pending; pending = []
        // give the page a moment to set itself up
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { queued.forEach { self.send("standIncoming", $0) } }
    }

    // MARK: incoming files
    func receive(fileAt url: URL) {
        let secured = url.startAccessingSecurityScopedResource()
        defer { if secured { url.stopAccessingSecurityScopedResource() } }
        let name = url.lastPathComponent
        let dest = incomingDir.appendingPathComponent(UUID().uuidString + "-" + name)
        do {
            if FileManager.default.fileExists(atPath: dest.path) { try FileManager.default.removeItem(at: dest) }
            try FileManager.default.copyItem(at: url, to: dest)
        } catch { return }
        deliver(["path": "/__incoming/" + dest.lastPathComponent, "name": name])
    }
    private func cleanIncoming() {
        let files = (try? FileManager.default.contentsOfDirectory(at: incomingDir, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
        for f in files {
            let date = (try? f.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? Date.distantPast
            guard Date().timeIntervalSince(date) > 3600 else { continue }
            // a video filmed here (or sent by the iPhone) that never made it into Stand is not thrown
            // away: it goes to Files › Stand › Recordings › Not saved, to keep or delete by hand
            let n = f.lastPathComponent
            if (n.hasPrefix("rec-") || n.hasPrefix("link-")) && ["mov", "mp4", "m4a", "webm"].contains(f.pathExtension.lowercased()) {
                let keep = documentsDir.appendingPathComponent("Recordings", isDirectory: true).appendingPathComponent("Not saved", isDirectory: true)
                try? FileManager.default.createDirectory(at: keep, withIntermediateDirectories: true)
                let df = DateFormatter(); df.dateFormat = "yyyy-MM-dd HH.mm"
                let dest = keep.appendingPathComponent("Video " + df.string(from: date) + "-" + String(n.prefix(12)) + "." + f.pathExtension)
                if (try? FileManager.default.moveItem(at: f, to: dest)) != nil { StandLog.write("kept an unsaved video in Recordings/Not saved: " + dest.lastPathComponent); continue }
            }
            try? FileManager.default.removeItem(at: f)
        }
    }

    // MARK: messages from the page
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let body = message.body as? [String: Any] ?? [:]
        switch message.name {
        case "standShare":
            guard let name = body["name"] as? String, let b64 = body["data"] as? String, let data = Data(base64Encoded: b64) else { return }
            let safe = name.replacingOccurrences(of: "/", with: "-")
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(safe)
            do { try data.write(to: url, options: .atomic) } catch { return }
            // straight to one app (Instagram, TikTok, YouTube, Facebook, WhatsApp): the video goes
            // into Photos and that app opens with it; if the app is not there, the share sheet
            if let to = body["to"] as? String, !to.isEmpty {
                shareTo(to, url)
                return
            }
            presentShareSheet(url)
        case "standOpen":
            guard let s = body["url"] as? String, let url = URL(string: s) else { return }
            let meta: [String: Any] = ["title": body["title"] as? String ?? "", "composer": body["composer"] as? String ?? ""]
            let browser = IMSLPBrowser(url: url) { [weak self] file, name in
                self?.deliver(["path": "/__incoming/" + file.lastPathComponent, "name": name, "meta": meta])
            }
            let nav = UINavigationController(rootViewController: browser)
            nav.modalPresentationStyle = .pageSheet
            present(nav, animated: true)
        case "standMedia":
            // the floating player of YouTube, Spotify and Apple Music (StandMediaFloat.swift)
            switch body["op"] as? String ?? "" {
            case "open":
                let f = media ?? StandMediaFloat(frame: .zero)
                media = f
                f.openOut = { url in UIApplication.shared.open(url) }
                f.closed = { [weak self] in self?.media = nil; self?.send("standMediaEvent", ["op": "closed"]) }
                f.event = { [weak self] m in self?.send("standMediaEvent", m) }
                f.open(body, in: view)
            case "close": media?.close()
            case "cmd": media?.command(body)
            case "edge": media?.place(body["edge"] as? String ?? "")
            case "find":
                // Listen → YouTube: the performances found, to choose one here (StandYouTubeFind.swift)
                let rid = body["rid"] as? Int ?? 0
                let q = body["q"] as? String ?? ""
                let back: ([[String: Any]]?) -> Void = { [weak self] items in
                    self?.send("standMediaEvent", ["op": "found", "rid": rid, "ok": items != nil, "items": items ?? []])
                }
                // (Apple Music: StandAppleMusicFind.swift)
                if body["svc"] as? String == "am" { StandAppleMusicFind.search(q, done: back) } else { StandYouTubeFind.search(q, done: back) }
            case "music":
                // Apple Music, played here (StandMusicPlay.swift), worked by the bar at the bottom
                let mp = music ?? StandMusicPlay()
                music = mp
                mp.event = { [weak self] m in self?.send("standMediaEvent", m) }
                mp.play(storeID: body["id"] as? String ?? "", title: body["title"] as? String ?? "")
            case "musicCmd": music?.command(body)
            case "chapters":
                // a YouTube video's chapters, for its moments (StandYouTubeFind.swift)
                let rid = body["rid"] as? Int ?? 0
                StandYouTubeFind.chapters(body["id"] as? String ?? "") { [weak self] items in self?.send("standMediaEvent", ["op": "chapters", "rid": rid, "items": items]) }
            case "check":
                // Find a score: which of these free scores are really there, as PDFs (asked for their
                // heading only), so only those that open are shown
                let rid = body["rid"] as? Int ?? 0
                let urls = (body["urls"] as? [String] ?? []).prefix(24)
                final class Box { var ok = [String: Bool](); let lock = NSLock() }
                let box = Box(); let group = DispatchGroup()
                for s in urls {
                    guard let u = URL(string: s), u.scheme == "https" else { continue }
                    var r = URLRequest(url: u, cachePolicy: .returnCacheDataElseLoad, timeoutInterval: 8); r.httpMethod = "HEAD"
                    group.enter()
                    URLSession.shared.dataTask(with: r) { _, resp, _ in
                        let h = resp as? HTTPURLResponse
                        let good = (h?.statusCode ?? 0) == 200 && ((h?.mimeType ?? "").lowercased().contains("pdf") || u.pathExtension.lowercased() == "pdf" && !(h?.mimeType ?? "").lowercased().contains("html"))
                        box.lock.lock(); box.ok[s] = good; box.lock.unlock(); group.leave()
                    }.resume()
                }
                group.notify(queue: .main) { [weak self] in self?.send("standMediaEvent", ["op": "checked", "rid": rid, "ok": box.ok]) }
            case "openApp":
                // Spotify, Apple Music: their own app, at what was chosen (the first that opens; then the web)
                let urls = (body["urls"] as? [String] ?? []).compactMap { URL(string: $0) }
                func next(_ i: Int) {
                    guard i < urls.count else { return }
                    UIApplication.shared.open(urls[i], options: [:]) { ok in if !ok { next(i + 1) } }
                }
                next(0)
            default: break
            }
        case "standDone":
            if let p = body["path"] as? String, p.hasPrefix("/__incoming/") {
                try? FileManager.default.removeItem(at: incomingDir.appendingPathComponent(String(p.dropFirst("/__incoming/".count))))
            }
        case "standOrientation":
            // "landscape" keeps the whole app sideways; "auto" lets it follow the iPad again
            orientationLock = (body["lock"] as? String) == "landscape" ? .landscape : nil
            if #available(iOS 16.0, *) { setNeedsUpdateOfSupportedInterfaceOrientations() }
            UIViewController.attemptRotationToDeviceOrientation()
        case "standFace":
            face.sensitivity = Float(body["sensitivity"] as? Double ?? 0.65)
            face.test = body["test"] as? Bool ?? false
            if body["on"] as? Bool == true { face.start() } else { face.stop() }
        case "standMotion":
            // how the iPhone is held (for the camera for the iPad), even with the screen locked upright
            if body["on"] as? Bool == true {
                hold.onAngle = { [weak self] a in self?.webView.evaluateJavaScript("window.standTilt && window.standTilt(\(a))", completionHandler: nil) }
                hold.start()
            } else { hold.stop() }
        case "standTick":
            // (a small click felt in the hand: the page bar passing a bookmark)
            tickGen.selectionChanged(); tickGen.prepare()
        case "standTap":
            tapper.sensitivity = body["sensitivity"] as? Double ?? 0.6
            if body["on"] as? Bool == true { tapper.start() } else { tapper.stop() }
        case "standRecognize":
            // a word written with the Pencil: read it and send the text back to the page
            let id = body["id"] as? String ?? ""
            let words = body["words"] as? [String] ?? []
            guard let b64 = body["png"] as? String, let data = Data(base64Encoded: b64), let image = UIImage(data: data)?.cgImage else {
                send("standRecognized", ["id": id, "text": ""]); return
            }
            if body["lines"] as? Bool == true {
                // (the top of a page: each line with where it is and how tall, for the title and composer)
                // (plain: numbers and names as printed — bar numbers, 1M2S — not corrected into words)
                WordReader.readLines(image, words: words, plain: body["plain"] as? Bool == true) { [weak self] lines in
                    self?.send("standRecognized", ["id": id, "text": lines.compactMap { $0["s"] as? String }.joined(separator: " "), "lines": lines])
                }
                return
            }
            WordReader.read(image, words: words) { [weak self] text in
                self?.send("standRecognized", ["id": id, "text": text])
            }
        case "standCutout":
            // a photo from a notebook page: find its subject (a person, a cello, an animal) and send
            // back a mask at the photo's own size (a see-through PNG, black where the subject is)
            let id = body["id"] as? String ?? ""
            guard let b64 = body["img"] as? String, let data = Data(base64Encoded: b64),
                  let src = CGImageSourceCreateWithData(data as CFData, nil),
                  let image = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
                send("standCutoutDone", ["id": id, "png": ""]); return
            }
            SubjectCutter.mask(image) { [weak self] png in
                self?.send("standCutoutDone", ["id": id, "png": png?.base64EncodedString() ?? ""])
            }
        case "standAudio":
            if body["rest"] as? Bool == true { StandAudioKeeper.shared.rest(recording: { [weak self] in self?.video.isRecording ?? false }); return }
            if body["wake"] as? Bool == true { StandAudioKeeper.shared.wake(); return }
            standSetSpeakerOverride(body["speaker"] as? Bool ?? false)
        case "standSave":
            files.save(body)
        case "standBusy":
            files.busy(body)
        case "standDiag":
            files.diag(body)
        case "standPickFolder":
            if let t = body["testPath"] as? String { StandFolderImport.shared.pickForTest(t) { [weak self] list in self?.send("standFolder", list) }; return }
            // (files: any kind can be chosen — PDFs, pictures, forScore's .4sc and .4sb, .zip —
            // nothing shown greyed out; they come in as if they were a folder)
            if body["any"] as? Bool == true { StandFolderImport.shared.pickAny(from: self, start: body["start"] as? String ?? "") { [weak self] list in self?.send("standFolder", list) }; return }
            if body["files"] as? Bool == true { StandFolderImport.shared.pickFiles(from: self) { [weak self] list in self?.send("standFolder", list) }; return }
            StandFolderImport.shared.pick(from: self) { [weak self] list in self?.send("standFolder", list) }
        case "standAwake":
            // (battery: the page says when nothing is going on, and the screen may then lock as iOS is set)
            UIApplication.shared.isIdleTimerDisabled = (body["on"] as? Bool) ?? true
        case "standScan":
            // (Apple's own document camera, when chosen in Settings › Scan: StandAppleScan.swift)
            if body["apple"] as? Bool == true, StandAppleScan.supported {
                face.stop()
                StandAppleScan().start(on: self) { [weak self] urls in
                    guard let self = self else { return }
                    let f = DateFormatter(); f.dateFormat = "d MMM yyyy HH.mm"
                    self.deliver(["paths": urls.map { "/__incoming/" + $0.lastPathComponent }, "name": "Scan " + f.string(from: Date()) + ".jpg"])
                }
                return
            }
            guard PageScanner.available else { return }
            face.stop()   // the scanner needs the camera
            let scanner = PageScanner()
            scanner.modalPresentationStyle = .fullScreen
            scanner.onFinish = { [weak self] urls in
                guard let self = self else { return }
                let f = DateFormatter(); f.dateFormat = "d MMM yyyy HH.mm"
                let paths = urls.map { "/__incoming/" + $0.lastPathComponent }
                self.deliver(["paths": paths, "name": "Scan " + f.string(from: Date()) + ".jpg"])
            }
            present(scanner, animated: true)
        case "standVideoIn":
            // a video brought in from Photos or Files at its own quality (StandVideoKit.swift)
            if let t = body["path"] as? String, body["cmd"] as? String == "test" {
                let p = t.hasPrefix("/") ? t : documentsDir.appendingPathComponent(t).path
                StandVideoKit.shared.bringInForTest(p); return
            }
            // a video kept in Recordings: let go when the recording is deleted; shared as it is
            // a video received from someone nearby (/__incoming/…): brought in like one from Files
            if body["cmd"] as? String == "bring", let p = body["path"] as? String, p.hasPrefix("/__incoming/") {
                let f = incomingDir.appendingPathComponent(String(p.dropFirst("/__incoming/".count))).standardizedFileURL
                guard f.path.hasPrefix(incomingDir.standardizedFileURL.path), FileManager.default.fileExists(atPath: f.path) else { return }
                StandVideoKit.shared.bringInReceived(f, name: (body["name"] as? String) ?? "Video")
                return
            }
            if body["cmd"] as? String == "forget", let m = body["path"] as? String, m.hasPrefix("/__media/") {
                let f = mediaDir.appendingPathComponent(String(m.dropFirst("/__media/".count))).standardizedFileURL
                if f.path.hasPrefix(mediaDir.standardizedFileURL.path) { try? FileManager.default.removeItem(at: f) }
                return
            }
            if body["cmd"] as? String == "share", let m = body["path"] as? String, m.hasPrefix("/__media/") {
                let f = mediaDir.appendingPathComponent(String(m.dropFirst("/__media/".count))).standardizedFileURL
                guard f.path.hasPrefix(mediaDir.standardizedFileURL.path), FileManager.default.fileExists(atPath: f.path) else { return }
                // (under the recording's own name: a link to the file, never a copy of a big video)
                let name = ((body["name"] as? String) ?? "Video").replacingOccurrences(of: "/", with: "-")
                let dir = FileManager.default.temporaryDirectory.appendingPathComponent("share-" + UUID().uuidString, isDirectory: true)
                try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                let named = dir.appendingPathComponent(name + "." + f.pathExtension)
                if (try? FileManager.default.linkItem(at: f, to: named)) == nil { try? FileManager.default.copyItem(at: f, to: named) }
                let target = FileManager.default.fileExists(atPath: named.path) ? named : f
                if let to = body["to"] as? String, !to.isEmpty { shareTo(to, target) } else { presentShareSheet(target) }
                return
            }
            var at: CGRect? = nil
            if let r = body["rect"] as? [Double], r.count == 4 { at = CGRect(x: r[0], y: r[1], width: r[2], height: r[3]) }
            StandVideoKit.shared.pick(from: body["from"] as? String ?? "photos", on: self, at: at, labels: body["labels"] as? [String] ?? [])
        case "standVideoOut":
            StandVideoKit.shared.out(body)
        case "standVideo":
            switch body["cmd"] as? String {
            case "open":
                face.stop()
                video.open(front: body["front"] as? Bool ?? true, shape: body["shape"] as? String, in: view)
            case "preview":
                // (the Record panel's picture: the same camera that records, where the panel shows it)
                if let r = body["rect"] as? [Double], r.count == 4 {
                    face.stop()
                    video.preview(front: body["front"] as? Bool ?? true, rect: CGRect(x: r[0], y: r[1], width: r[2], height: r[3]), in: view)
                }
            case "unpreview": video.unpreview()
            case "record": video.record()
            case "stop": video.stop()
            case "close": video.close()
            default: break
            }
        default: break
        }
    }

    // MARK: web view
    // Microphone and camera for the page: the app already has the system permission.
    @available(iOS 15.0, *)
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        // (asked once, by iOS itself, the first time; then the answer stands: no second question
        // from the web page)
        let askMic: (@escaping (Bool) -> Void) -> Void = { done in
            switch AVAudioSession.sharedInstance().recordPermission {
            case .granted: done(true)
            case .denied: done(false)
            default: AVAudioSession.sharedInstance().requestRecordPermission { ok in DispatchQueue.main.async { done(ok) } }
            }
        }
        let askCam: (@escaping (Bool) -> Void) -> Void = { done in
            switch AVCaptureDevice.authorizationStatus(for: .video) {
            case .authorized: done(true)
            case .notDetermined: AVCaptureDevice.requestAccess(for: .video) { ok in DispatchQueue.main.async { done(ok) } }
            default: done(false)
            }
        }
        switch type {
        case .microphone: askMic { decisionHandler($0 ? .grant : .deny) }
        case .camera: askCam { decisionHandler($0 ? .grant : .deny) }
        default: askMic { m in askCam { c in decisionHandler(m && c ? .grant : .deny) } }
        }
    }

    // Links meant for a new tab (IMSLP pages, shops) open in Safari.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url { UIApplication.shared.open(url) }
        return nil
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = navigationAction.request.url, let scheme = url.scheme?.lowercased(),
           !["stand", "about", "blob", "data"].contains(scheme),
           navigationAction.targetFrame?.isMainFrame ?? true {
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    // Reload if the web content process is ever terminated in the background.
    // (the page opens again where you were: the score and the page it was on)
    // (twice within two minutes: what was open is what stops it, so the page opens on the home screen
    // instead of going back to it, and cannot stop again and again)
    private var stops: [Double] = []
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        let state = UIApplication.shared.applicationState == .active ? "in use" : "in the background"
        let now = Date().timeIntervalSince1970
        stops = stops.filter { now - $0 < 120 } + [now]
        let again = stops.count >= 2
        StandLog.write("the page stopped (\(state)), opened again" + (again ? " on the home screen (stopped twice in two minutes)" : ""))
        pageReady = false
        // (the floating video goes with it: the page opening again knows nothing of it, and it was left
        // alone over the screen, its buttons gone with the page — the app looked stuck on the video)
        media?.close()
        webView.load(URLRequest(url: URL(string: again ? "stand://app/index.html" : "stand://app/index.html?recover=1")!))
    }

    // iOS is short of memory: the page lets go of what it can draw again later
    override func didReceiveMemoryWarning() {
        super.didReceiveMemoryWarning()
        StandLog.write("memory warning")
        webView?.evaluateJavaScript("window.standMemoryLow && window.standMemoryLow()", completionHandler: nil)
    }
}

// MARK: - The subject of a photo, cut out
// The system's subject lifting (iOS 17 and later): every subject it finds in the photo (people,
// instruments, animals) together, as one mask the size of the photo. Older systems have none, and the
// page then does not offer it (standCaps.cutout).
enum SubjectCutter {
    static var available: Bool { if #available(iOS 17.0, *) { return true } else { return false } }
    static func mask(_ image: CGImage, done: @escaping (Data?) -> Void) {
        guard #available(iOS 17.0, *) else { done(nil); return }
        DispatchQueue.global(qos: .userInitiated).async {
            var out: Data?
            let handler = VNImageRequestHandler(cgImage: image, options: [:])
            let request = VNGenerateForegroundInstanceMaskRequest()
            // (a person's own outline, at its best quality: finer in the hair than the subject's mask)
            let person = VNGeneratePersonSegmentationRequest()
            person.qualityLevel = .accurate
            person.outputPixelFormat = kCVPixelFormatType_OneComponent8
            do {
                try handler.perform([request])
                if let obs = request.results?.first, !obs.allInstances.isEmpty {
                    // every subject found, at the photo's full size
                    let buffer = try obs.generateScaledMaskForImage(forInstances: obs.allInstances, from: handler)
                    let extent = CGRect(x: 0, y: 0, width: image.width, height: image.height)
                    var mask = CIImage(cvPixelBuffer: buffer)
                    // where there is a person, the person's outline is added (the hair the subject's mask
                    // missed), but only near the subject found, so nobody else in the photo comes along
                    if (try? handler.perform([person])) != nil, let pb = person.results?.first?.pixelBuffer {
                        var pm = CIImage(cvPixelBuffer: pb)
                        pm = pm.transformed(by: CGAffineTransform(scaleX: extent.width / max(1, pm.extent.width), y: extent.height / max(1, pm.extent.height)))
                        let near = mask.applyingFilter("CIMorphologyMaximum", parameters: [kCIInputRadiusKey: 8]).cropped(to: extent)
                        let hair = pm.applyingFilter("CIMultiplyCompositing", parameters: [kCIInputBackgroundImageKey: near]).cropped(to: extent)
                        mask = hair.applyingFilter("CIMaximumCompositing", parameters: [kCIInputBackgroundImageKey: mask]).cropped(to: extent)
                    }
                    // (the edge is cleaned on the page: snapped to the photo, the halo taken out, cutrefine.js)
                    let black = CIImage(color: CIColor(red: 0, green: 0, blue: 0, alpha: 1)).cropped(to: extent)
                    let clear = CIImage(color: CIColor(red: 0, green: 0, blue: 0, alpha: 0)).cropped(to: extent)
                    let blend = CIFilter(name: "CIBlendWithMask", parameters: [kCIInputImageKey: black, kCIInputBackgroundImageKey: clear, kCIInputMaskImageKey: mask])
                    if let img = blend?.outputImage?.cropped(to: extent), let space = CGColorSpace(name: CGColorSpace.sRGB) {
                        out = CIContext().pngRepresentation(of: img, format: .RGBA8, colorSpace: space)
                    }
                }
            } catch {}
            DispatchQueue.main.async { done(out) }
        }
    }
}

// MARK: - Words written with the Pencil
// Reads handwriting with the system's text recognition. The music words are given to it so that
// "violin" or "cello" come out spelled right.
enum WordReader {
    static func read(_ image: CGImage, words: [String], done: @escaping (String) -> Void) {
        DispatchQueue.global(qos: .userInitiated).async {
            let request = VNRecognizeTextRequest { finished, _ in
                let lines = (finished.results as? [VNRecognizedTextObservation] ?? []).compactMap { $0.topCandidates(1).first?.string }
                let text = lines.joined(separator: " ").trimmingCharacters(in: .whitespacesAndNewlines)
                DispatchQueue.main.async { done(text) }
            }
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = true
            request.recognitionLanguages = ["en-US", "pt-PT", "de-DE", "fr-FR", "it-IT", "es-ES"]
            request.customWords = words
            do {
                try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
            } catch {
                DispatchQueue.main.async { done("") }
            }
        }
    }
    // Printed lines of text with their boxes, as parts of the picture (0…1, from the top left).
    static func readLines(_ image: CGImage, words: [String], plain: Bool = false, done: @escaping ([[String: Any]]) -> Void) {
        DispatchQueue.global(qos: .userInitiated).async {
            let request = VNRecognizeTextRequest { finished, _ in
                var out: [[String: Any]] = []
                for o in finished.results as? [VNRecognizedTextObservation] ?? [] {
                    guard let c = o.topCandidates(1).first else { continue }
                    let b = o.boundingBox
                    out.append(["s": c.string, "x": Double(b.minX), "y": Double(1 - b.maxY), "w": Double(b.width), "h": Double(b.height), "c": Double(c.confidence)])
                }
                DispatchQueue.main.async { done(out) }
            }
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = !plain
            // (small print too: the bar numbers under a staff are about a hundredth of the page high)
            if plain { request.minimumTextHeight = 0.004 }
            request.recognitionLanguages = ["en-US", "de-DE", "fr-FR", "it-IT", "es-ES", "pt-PT"]
            request.customWords = words
            do {
                try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
            } catch {
                DispatchQueue.main.async { done([]) }
            }
        }
    }
}

// MARK: - IMSLP browser that catches the PDF
// You browse IMSLP normally (and accept their terms yourself); when a PDF arrives,
// it is saved and handed to Stand, and the sheet closes.
final class IMSLPBrowser: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private let start: URL
    private let onFile: (URL, String) -> Void
    private var web: WKWebView!
    private let status = UILabel()
    private var dest: URL?
    private var fileName = "score.pdf"

    init(url: URL, onFile: @escaping (URL, String) -> Void) {
        self.start = url; self.onFile = onFile
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError() }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Scores"
        view.backgroundColor = .systemBackground
        navigationItem.leftBarButtonItem = UIBarButtonItem(barButtonSystemItem: .close, target: self, action: #selector(close))
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        // (the terms accepted with "I understand", but the page did not go on — the acceptance kept
        // but the page shown from before: it is asked for again, fresh, so the score comes through
        // without closing the sheet and opening it again)
        let ucc = WKUserContentController()
        ucc.add(retryRelay, name: "imslpRetry")
        ucc.addUserScript(WKUserScript(source: Self.retryJS, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        config.userContentController = ucc
        retryRelay.owner = self
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.translatesAutoresizingMaskIntoConstraints = false
        status.text = "Accept the publisher’s terms if asked. The score is added to Stand as soon as the PDF arrives."
        status.font = .preferredFont(forTextStyle: .footnote)
        status.textColor = .secondaryLabel
        status.numberOfLines = 0
        status.textAlignment = .center
        status.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(status); view.addSubview(web)
        NSLayoutConstraint.activate([
            status.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 8),
            status.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            status.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            web.topAnchor.constraint(equalTo: status.bottomAnchor, constant: 8),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])
        web.load(URLRequest(url: start))
    }
    @objc private func close() { dismiss(animated: true) }

    // A tap on "I understand" (or Accept, I agree, Continue); two and a half seconds later the same
    // button still on the same page: the page is asked for again from IMSLP (at most twice; then
    // the link first opened).
    private static let retryJS = """
    (function () {
      var words = /\\b(i understand|i agree|accept|agree|continue)\\b/i;
      document.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('a, button, input[type=submit], input[type=button]') : null;
        if (!t) return;
        var tx = ((t.innerText || t.value || '') + '').trim();
        if (!words.test(tx) || tx.length > 40) return;
        var href = location.href;
        setTimeout(function () {
          if (location.href !== href || !t.isConnected) return;
          var r = t.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) return;
          try { window.webkit.messageHandlers.imslpRetry.postMessage(href); } catch (err) {}
        }, 2500);
      }, true);
    })();
    """
    private final class RetryRelay: NSObject, WKScriptMessageHandler {
        weak var owner: IMSLPBrowser?
        func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { owner?.stuck(m.body as? String ?? "") }
    }
    private let retryRelay = RetryRelay()
    private var retries = 0
    fileprivate func stuck(_ href: String) {
        guard web.url?.absoluteString == href else { return }
        retries += 1
        if retries <= 2 { status.text = "Opening the score…"; web.reloadFromOrigin() }
        else if retries == 3 { status.text = "Opening the score…"; web.load(URLRequest(url: start, cachePolicy: .reloadIgnoringLocalCacheData)) }
    }

    private func isPDF(_ response: URLResponse) -> Bool {
        let mime = (response.mimeType ?? "").lowercased()
        return mime == "application/pdf" || mime == "application/x-pdf" || (response.url?.pathExtension.lowercased() == "pdf" && mime != "text/html")
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if isPDF(navigationResponse.response) { decisionHandler(.download) } else { decisionHandler(.allow) }
    }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
        status.text = "Downloading…"
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
        status.text = "Downloading…"
    }
    // Links that open a new window stay in this sheet.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        webView.load(navigationAction.request)
        return nil
    }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                  completionHandler: @escaping (URL?) -> Void) {
        fileName = suggestedFilename.isEmpty ? "score.pdf" : suggestedFilename
        if !fileName.lowercased().hasSuffix(".pdf") { fileName += ".pdf" }
        let url = incomingDir.appendingPathComponent(UUID().uuidString + "-" + fileName)
        dest = url
        completionHandler(url)
    }
    func downloadDidFinish(_ download: WKDownload) {
        guard let dest = dest else { return }
        let name = fileName
        DispatchQueue.main.async {
            self.dismiss(animated: true) { self.onFile(dest, name) }
        }
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        DispatchQueue.main.async { self.status.text = "The download failed. Tap the download link again." }
    }
}

// MARK: - Turning pages by winking
// Uses ARKit face tracking (front camera, nothing is recorded). A wink is one eye closed while
// the other stays open for a short moment; a normal blink closes both and is ignored.
// MARK: - Tap on the stand
// A firm, short knock on the iPad or its music stand turns to the next page. The sound of playing
// and the steady vibration of bowing are ignored: a tap must be a sharp spike that is quiet
// both just before it and just after it.
// MARK: - How the device is held
// From the accelerometer, so it works with the screen's rotation lock on: 0 upright, 90 turned
// to the left (top to the left), -90 turned to the right, 180 upside down. Lying flat, or half
// way between two, keeps the last answer.
final class HoldSensor {
    var onAngle: ((Int) -> Void)?
    private let motion = CMMotionManager()
    private var angle: Int?
    func start() {
        guard motion.isAccelerometerAvailable, !motion.isAccelerometerActive else { if let a = angle { onAngle?(a) }; return }
        motion.accelerometerUpdateInterval = 1.0 / 8
        motion.startAccelerometerUpdates(to: .main) { [weak self] data, _ in
            guard let self = self, let g = data?.acceleration else { return }
            let x = g.x, y = g.y, z = g.z
            if abs(z) > 0.85 { return }
            var next: Int?
            if abs(x) > abs(y) + 0.3 { next = x < 0 ? 90 : -90 }
            else if abs(y) > abs(x) + 0.3 { next = y < 0 ? 0 : 180 }
            if let n = next, n != self.angle { self.angle = n; self.onAngle?(n) }
        }
    }
    func stop() { if motion.isAccelerometerActive { motion.stopAccelerometerUpdates() }; angle = nil }
}

final class StandTapper: NSObject {
    static var supported: Bool { CMMotionManager().isDeviceMotionAvailable }
    var onEvent: (([String: Any]) -> Void)?
    var sensitivity: Double = 0.6      // 0 (firm taps only) ... 1 (light taps)
    private(set) var running = false
    private let motion = CMMotionManager()
    private let queue: OperationQueue = {
        let q = OperationQueue()
        q.maxConcurrentOperationCount = 1
        q.name = "stand.tap"
        return q
    }()
    private var history: [(t: TimeInterval, m: Double)] = []
    private var pending: TimeInterval?
    private var lastTap: TimeInterval = 0

    func start() {
        guard Self.supported, !running else { return }
        motion.deviceMotionUpdateInterval = 1.0 / 100
        history.removeAll(); pending = nil
        motion.startDeviceMotionUpdates(to: queue) { [weak self] data, _ in
            guard let self = self, let a = data?.userAcceleration else { return }
            self.process(sqrt(a.x * a.x + a.y * a.y + a.z * a.z), CACurrentMediaTime())
        }
        running = true
    }
    func stop() {
        guard running else { return }
        motion.stopDeviceMotionUpdates()
        running = false
        queue.addOperation { [weak self] in self?.history.removeAll(); self?.pending = nil }
    }

    // Runs on the motion queue, about 100 times a second.
    private func process(_ m: Double, _ now: TimeInterval) {
        history.append((now, m))
        history.removeAll { now - $0.t > 0.6 }
        let s = min(1, max(0, sensitivity))
        let threshold = 0.9 - 0.55 * s          // in g
        if pending == nil, m >= threshold, now - lastTap > 0.6 { pending = now }
        guard let p = pending, now - p >= 0.15 else { return }
        pending = nil
        // quiet before the knock, and the knock dies away quickly
        let before = history.filter { $0.t < p - 0.03 && $0.t >= p - 0.3 }.map { $0.m }
        let after = history.filter { $0.t > p + 0.02 }.map { $0.m }
        guard !after.isEmpty else { return }
        let avgBefore = before.isEmpty ? 0 : before.reduce(0, +) / Double(before.count)
        let avgAfter = after.reduce(0, +) / Double(after.count)
        if avgBefore < threshold * 0.2, avgAfter < threshold * 0.45 {
            lastTap = now
            DispatchQueue.main.async { self.onEvent?(["type": "tap"]) }
        }
    }
}

final class FaceTurner: NSObject, ARSessionDelegate {
    static var supported: Bool { ARFaceTrackingConfiguration.isSupported }
    private let session = ARSession()
    var onEvent: (([String: Any]) -> Void)?
    var sensitivity: Float = 0.65
    var test = false
    private(set) var running = false
    private var candidate: (eye: String, since: TimeInterval)?
    private var locked = false
    private var lastFire: TimeInterval = 0
    private var lastLevels: TimeInterval = 0
    private var smoothL: Float?
    private var smoothR: Float?
    // Looking at the iPad? From the turn of the head and where the eyes point (both from the face
    // tracking), against the direction of the camera, which sits beside the screen. Looking away (at
    // a teacher, a partner) the face is turned and one eye can look shut: no wink counts then, nor
    // for a moment after coming back to the music.
    private var lookSince: TimeInterval?
    private var awaySince: TimeInterval?
    private var lookGaze: Float = 0
    private var lookHead: Float = 0
    // A hand in front of the eyes covers them, and the covered eye can look closed: no page turns
    // while a hand is over the eyes (and for a moment after). Only a hand over the eyes counts, so
    // a violinist's left hand beside the face changes nothing.
    private let faceQueue = DispatchQueue(label: "stand.face")
    private let handQueue = DispatchQueue(label: "stand.hand")
    private var handUntil: TimeInterval = 0
    private var handBusy = false
    private var frameCount = 0
    private var lastHandCheck: CFTimeInterval = 0
    private lazy var handRequest: VNDetectHumanHandPoseRequest = {
        let r = VNDetectHumanHandPoseRequest(); r.maximumHandCount = 2; return r
    }()

    override init() {
        super.init()
        session.delegate = self
        session.delegateQueue = faceQueue
    }
    func start() {
        guard Self.supported, !running else { return }
        let config = ARFaceTrackingConfiguration()
        config.isLightEstimationEnabled = false
        config.maximumNumberOfTrackedFaces = 1
        // (battery: 30 pictures a second, not 60; a wink lasts several of them either way)
        if let f = ARFaceTrackingConfiguration.supportedVideoFormats.filter({ $0.framesPerSecond >= 30 }).min(by: { $0.framesPerSecond < $1.framesPerSecond }) {
            config.videoFormat = f
        }
        session.run(config, options: [.resetTracking, .removeExistingAnchors])
        running = true
    }
    func stop() {
        guard running else { return }
        session.pause()
        running = false
        candidate = nil
        locked = false
        smoothL = nil; smoothR = nil
        handUntil = 0
        lookSince = nil; awaySince = nil; lookGaze = 0; lookHead = 0
    }
    // About ten times a second: is a hand over the eyes? (Vision on the camera picture, off the face queue.)
    func session(_ session: ARSession, didUpdate frame: ARFrame) {
        frameCount += 1
        // (battery: the hand is looked for about eight times a second, whatever the camera's speed)
        let tHand = CACurrentMediaTime()
        guard tHand - lastHandCheck >= 0.12, !handBusy,
              let face = frame.anchors.compactMap({ $0 as? ARFaceAnchor }).first, face.isTracked else { return }
        // where the eyes are in the camera picture (0...1, Vision's way: origin at the bottom left)
        let size = frame.camera.imageResolution
        func project(_ t: simd_float4x4) -> CGPoint {
            let w = face.transform * t
            let p = frame.camera.projectPoint(simd_float3(w.columns.3.x, w.columns.3.y, w.columns.3.z), orientation: .landscapeRight, viewportSize: size)
            return CGPoint(x: p.x / size.width, y: 1 - p.y / size.height)
        }
        let l = project(face.leftEyeTransform), r = project(face.rightEyeTransform)
        let d = max(0.04, hypot(l.x - r.x, l.y - r.y))
        let eyes = CGRect(x: min(l.x, r.x) - d * 0.7, y: min(l.y, r.y) - d * 0.7, width: abs(l.x - r.x) + d * 1.4, height: abs(l.y - r.y) + d * 1.4)
        handBusy = true; lastHandCheck = tHand
        let buffer = frame.capturedImage
        handQueue.async { [weak self] in
            guard let self = self else { return }
            var over = false
            let handler = VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up, options: [:])
            if (try? handler.perform([self.handRequest])) != nil, let hands = self.handRequest.results {
                for h in hands {
                    guard let pts = try? h.recognizedPoints(.all) else { continue }
                    let good = pts.values.filter { $0.confidence > 0.3 }
                    // fingers or the palm inside the eye area
                    if good.filter({ eyes.contains($0.location) }).count >= 2 { over = true; break }
                    if good.count >= 6 {
                        let xs = good.map { $0.location.x }, ys = good.map { $0.location.y }
                        let box = CGRect(x: xs.min()!, y: ys.min()!, width: xs.max()! - xs.min()!, height: ys.max()! - ys.min()!)
                        let i = box.intersection(eyes)
                        if !i.isNull && i.width * i.height > eyes.width * eyes.height * 0.3 { over = true; break }
                    }
                }
            }
            let until = CACurrentMediaTime() + 0.8
            self.faceQueue.async {
                if over { self.handUntil = until; self.candidate = nil }
                self.handBusy = false
            }
        }
    }
    // Called for every camera frame (about 30 times a second). A wink is one eye closing while the
    // other stays comparatively open. It is judged by the difference between the two eyes rather
    // than by how far each eye closes, so a relaxed, natural wink counts and no exaggerated face is needed.
    func session(_ session: ARSession, didUpdate anchors: [ARAnchor]) {
        guard let face = anchors.compactMap({ $0 as? ARFaceAnchor }).first, face.isTracked else {
            candidate = nil; return
        }
        let rawL = Float(face.blendShapes[.eyeBlinkLeft]?.floatValue ?? 0)
        let rawR = Float(face.blendShapes[.eyeBlinkRight]?.floatValue ?? 0)
        // (local values, never `!`: stop() on the main thread may clear these between two lines here)
        let left = smoothL.map { $0 * 0.3 + rawL * 0.7 } ?? rawL
        let right = smoothR.map { $0 * 0.3 + rawR * 0.7 } ?? rawR
        smoothL = left; smoothR = right
        let now = CACurrentMediaTime()
        let handOver = now < handUntil
        // (the eyes' direction is not trusted from the moment an eye starts to close for a wink)
        let look = lookingAt(face, now, closing: max(left, right) > max(0.1, (0.28 - 0.18 * min(1, max(0, sensitivity))) * 0.7))
        if test && now - lastLevels > 0.07 {
            lastLevels = now
            emit(["type": "levels", "l": Double(left), "r": Double(right), "hand": handOver,
                  "look": look, "head": Double(lookHead), "gaze": Double(lookGaze)])
        }
        // a hand over the eyes: nothing counts (the detector stays ready for when it moves away)
        if handOver { candidate = nil; return }
        // Sensitivity 0...1 (higher = easier). At the default the closing eye needs to reach about
        // 0.16 and be about 0.26 more closed than the other eye; at maximum about 0.11 and 0.19.
        let s = min(1, max(0, sensitivity))
        let closedNeeded = 0.28 - 0.18 * s
        let gapNeeded = 0.4 - 0.22 * s
        if locked {
            // re-arm once the eyes are back together (both open, or both the same) so a
            // squinting or half-open eye never leaves the detector stuck
            if (left < 0.22 && right < 0.22) || abs(left - right) < 0.08 { locked = false }
            return
        }
        var eye: String?
        if right >= closedNeeded && right - left >= gapNeeded { eye = "right" }
        else if left >= closedNeeded && left - right >= gapNeeded { eye = "left" }
        guard let e = eye else { candidate = nil; return }
        if let c = candidate, c.eye == e {
            // about two frames in a row, so a single noisy frame can't turn a page
            if now - c.since >= 0.04 && now - lastFire > 0.35 {
                lastFire = now; locked = true; candidate = nil
                emit(["type": "wink", "eye": e, "look": look])
            }
        } else {
            candidate = (e, now)
        }
    }
    // The angle (degrees) between where the face points and the camera, and between where the eyes
    // look and the camera. The screen is next to the camera: at a normal distance every part of the
    // music is within about 30 degrees of it; a teacher beside the stand is well beyond.
    private func lookingAt(_ face: ARFaceAnchor, _ now: TimeInterval, closing: Bool) -> Bool {
        guard let cam = session.currentFrame?.camera.transform else { return true }
        let rel = simd_mul(simd_inverse(cam), face.transform)                 // the face, seen from the camera
        let pos = simd_make_float3(rel.columns.3.x, rel.columns.3.y, rel.columns.3.z)
        guard simd_length(pos) > 0.05 else { return true }
        let toCam = simd_normalize(-pos)
        let rot = simd_float3x3(simd_make_float3(rel.columns.0.x, rel.columns.0.y, rel.columns.0.z),
                                simd_make_float3(rel.columns.1.x, rel.columns.1.y, rel.columns.1.z),
                                simd_make_float3(rel.columns.2.x, rel.columns.2.y, rel.columns.2.z))
        let fwd = simd_normalize(simd_mul(rot, simd_float3(0, 0, 1)))        // out of the face
        let deg: (simd_float3, simd_float3) -> Float = { a, b in acos(max(-1, min(1, simd_dot(a, b)))) * 180 / .pi }
        lookHead = deg(fwd, toCam)
        // (with an eye closing the eyes' direction is not to be trusted: the one from just before stays)
        if !closing {
            let la = face.lookAtPoint
            if simd_length(la) > 0.01 { lookGaze = deg(simd_normalize(simd_mul(rot, la)), toCam) }
        }
        // (the eyes on the music, the face toward it: a look at a teacher or a partner beside the stand —
        // even with the head still turned toward the iPad, the eyes alone gone aside — is not)
        let now_ok = lookHead < 30 && lookGaze < 28
        if !now_ok {
            // (a frame or two out of range — a jitter of the tracking — changes nothing; a quarter of a
            // second away does)
            let away = awaySince ?? now; awaySince = away
            if now - away < 0.2, let since = lookSince { return now - since >= 0.6 }
            lookSince = nil; return false
        }
        awaySince = nil
        let since = lookSince ?? now; lookSince = since
        // (back on the music for a moment first: the face turning back is not a wink)
        return now - since >= 0.6
    }
    func session(_ session: ARSession, didFailWithError error: Error) {
        running = false
        emit(["type": "unsupported"])
    }
    private func emit(_ message: [String: Any]) {
        DispatchQueue.main.async { self.onEvent?(message) }
    }
}

// MARK: - Sound routing
// The microphone is always the iPad's, so the tuner and recordings hear the room. Sound output
// follows whatever is connected (Bluetooth included) unless the user asks for the iPad speaker.
func standPreferBuiltInMicrophone() {
    let session = AVAudioSession.sharedInstance()
    guard let inputs = session.availableInputs,
          let builtIn = inputs.first(where: { $0.portType == .builtInMic }) else { return }
    if session.preferredInput?.uid == builtIn.uid { return }   // (already: asking again can make a gap in the sound)
    try? session.setPreferredInput(builtIn)
}
var standSpeakerWanted = false
func standSetSpeakerOverride(_ on: Bool) {
    standSpeakerWanted = on
    standApplyRoute()
}
// The iPad's (or iPhone's) microphone; the sound to Bluetooth when it is there, unless the
// speaker is asked for. While the microphone listens, the kind of sound keeps Bluetooth and the
// speaker allowed (the web view's own play-and-record would send it to the earpiece or drop it).
func standApplyRoute() {
    let session = AVAudioSession.sharedInstance()
    if session.category == .playAndRecord {
        let want: AVAudioSession.CategoryOptions = [.defaultToSpeaker, .allowBluetoothA2DP, .allowAirPlay, .mixWithOthers]
        // Bluetooth "hands-free" (the call mode: the headphones' own microphone, and sound like
        // under water) is never wanted: the web view asks for it when its microphone opens, and
        // once it is on it stays even after the microphone is put down. Taking it away keeps the
        // headphones in full sound while the iPad's microphone listens.
        let handsFree = AVAudioSession.CategoryOptions(rawValue: 0x4)
        if !session.categoryOptions.contains(.defaultToSpeaker) || !session.categoryOptions.contains(.allowBluetoothA2DP)
            || session.categoryOptions.contains(handsFree) {
            try? session.setCategory(.playAndRecord, mode: session.mode, options: want)
        }
    }
    standPreferBuiltInMicrophone()
    if standSpeakerWanted {
        let onSpeaker = session.currentRoute.outputs.contains { $0.portType == .builtInSpeaker }
        if !onSpeaker {
            if session.category == .playAndRecord { try? session.overrideOutputAudioPort(.speaker) }
            else {
                // (the speaker can only be chosen in play-and-record: the kind of sound is made so)
                try? session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .mixWithOthers])
                try? session.overrideOutputAudioPort(.speaker)
            }
        }
    } else if session.category == .playAndRecord && standSpeakerForced {
        // (only when the speaker had been forced: setting "none" again and again can make a gap)
        try? session.overrideOutputAudioPort(.none)
    }
    standSpeakerForced = standSpeakerWanted && session.category == .playAndRecord
}
var standSpeakerForced = true   // (at the start it is not known: "none" is said once)

// MARK: - Video recording
// Records camera and microphone natively (H.264 + AAC), so it works on every iPad, while the
// score stays on screen. A small preview floats over the page and can be dragged anywhere.
final class NativeVideo: NSObject, AVCaptureFileOutputRecordingDelegate {
    var onEvent: (([String: Any]) -> Void)?
    private let session = AVCaptureSession()
    private let output = AVCaptureMovieFileOutput()
    var isRecording: Bool { output.isRecording }
    private let queue = DispatchQueue(label: "stand.video")
    private var preview: PreviewView?
    private var levelTimer: Timer?
    private var front = true
    private weak var host: UIView?

    final class PreviewView: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var previewLayer: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }

    // (the shape the video is cut to when it is not the iPad's own way round: "portrait" or "landscape")
    private var shape: String?
    // (where the Record panel shows the camera, before anything is recorded; nil: the small floating picture)
    private var panel: CGRect?

    // (a camera being opened: asked again meanwhile, only the place of the picture changes)
    private var opening = false
    private var wanted = false   // (still asked for: unpreview/close while the camera was opening leaves it closed)
    func preview(front: Bool, rect: CGRect, in host: UIView) {
        if output.isRecording { return }
        panel = rect
        if (opening || session.isRunning) && self.front == front && self.host === host {
            // already there: moved, never made again
            if let v = preview { v.frame = rect; orientationChanged() } else if !opening { showPreview(); orientationChanged() }
            return
        }
        open(front: front, shape: nil, in: host, keepPanel: true)
    }

    func unpreview() {
        guard panel != nil else { return }
        panel = nil
        if !output.isRecording { close() }
    }

    func open(front: Bool, shape: String? = nil, in host: UIView, keepPanel: Bool = false) {
        if !keepPanel { panel = nil }
        self.shape = shape
        self.front = front
        self.host = host
        opening = true
        wanted = true
        AVCaptureDevice.requestAccess(for: .video) { video in
            AVCaptureDevice.requestAccess(for: .audio) { audio in
                guard video && audio else { DispatchQueue.main.async { self.opening = false }; self.emit(["type": "error", "reason": "permission"]); return }
                self.queue.async { self.configure() }
            }
        }
    }

    private func configure() {
        let position: AVCaptureDevice.Position = front ? .front : .back
        // Front to back with the camera already on: only the camera itself is swapped, while it runs
        // (the sound, the microphone and the rest stay as they are) — quick, with no black pause.
        if session.isRunning, let old = session.inputs.compactMap({ $0 as? AVCaptureDeviceInput }).first(where: { $0.device.hasMediaType(.video) }) {
            if old.device.position == position { DispatchQueue.main.async { self.opening = false; guard self.wanted else { self.close(); return }; self.showPreviewIfNeeded(); self.orientationChanged(); self.startLevels(); self.emit(["type": "ready"]) }; return }
            if let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position), let videoIn = try? AVCaptureDeviceInput(device: camera) {
                session.beginConfiguration()
                session.removeInput(old)
                if session.canAddInput(videoIn) { session.addInput(videoIn) } else { session.addInput(old) }
                if let c = output.connection(with: .video) {
                    if c.isVideoMirroringSupported { c.automaticallyAdjustsVideoMirroring = false; c.isVideoMirrored = false }
                    if c.isVideoStabilizationSupported { c.preferredVideoStabilizationMode = .auto }
                }
                session.commitConfiguration()
                DispatchQueue.main.async { self.opening = false; guard self.wanted else { self.close(); return }; self.showPreviewIfNeeded(); self.orientationChanged(); self.startLevels(); self.emit(["type": "ready"]) }
                return
            }
        }
        // one session that plays (metronome, count-in) and records at the same time
        try? AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default,
                                                         options: [.defaultToSpeaker, .allowBluetoothA2DP, .allowAirPlay, .mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        standApplyRoute()
        session.beginConfiguration()
        session.automaticallyConfiguresApplicationAudioSession = false   // keep the app's audio (metronome) playing
        if session.canSetSessionPreset(.hd1280x720) { session.sessionPreset = .hd1280x720 } else { session.sessionPreset = .high }
        for input in session.inputs { session.removeInput(input) }
        guard let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position) ?? AVCaptureDevice.default(for: .video),
              let videoIn = try? AVCaptureDeviceInput(device: camera), session.canAddInput(videoIn) else {
            session.commitConfiguration()
            DispatchQueue.main.async { self.opening = false }
            emit(["type": "error", "reason": "camera"])
            return
        }
        session.addInput(videoIn)
        // (the iPad's own microphone, never the headphones': it hears the instrument in the room)
        standPreferBuiltInMicrophone()
        if let mic = AVCaptureDevice.default(.builtInMicrophone, for: .audio, position: .unspecified) ?? AVCaptureDevice.default(for: .audio), let audioIn = try? AVCaptureDeviceInput(device: mic), session.canAddInput(audioIn) {
            session.addInput(audioIn)
        }
        if !session.outputs.contains(output) && session.canAddOutput(output) { session.addOutput(output) }
        if let c = output.connection(with: .video) {
            if c.isVideoMirroringSupported { c.automaticallyAdjustsVideoMirroring = false; c.isVideoMirrored = false }
            if c.isVideoStabilizationSupported { c.preferredVideoStabilizationMode = .auto }
        }
        session.commitConfiguration()
        if !session.isRunning { session.startRunning() }
        DispatchQueue.main.async {
            self.opening = false
            // (put away while it was opening — the iPhone chosen as the camera, the panel closed: never shown)
            guard self.wanted else { self.close(); return }
            self.showPreview()
            self.orientationChanged()
            self.startLevels()
            self.emit(["type": "ready"])
        }
    }

    func record(tries: Int = 0) {
        let o = currentOrientation
        queue.async {
            if let c = self.output.connection(with: .video), c.isVideoOrientationSupported { c.videoOrientation = o }
            // (no active picture connection: startRecording would throw and close Stand. The first time
            // the camera is started its picture can take a moment to begin — then it is waited for, up to
            // four seconds, instead of the recording failing the first time and working the second)
            guard self.session.isRunning, !self.output.isRecording, self.output.connection(with: .video)?.isActive == true else {
                if !self.output.isRecording && tries < 40 && self.wanted {
                    if !self.session.isRunning { self.session.startRunning() }
                    self.queue.asyncAfter(deadline: .now() + 0.1) { DispatchQueue.main.async { self.record(tries: tries + 1) } }
                    return
                }
                self.emit(["type": "error", "reason": "record", "message": "The camera is not ready."]); return
            }
            let url = incomingDir.appendingPathComponent("rec-" + UUID().uuidString + ".mov")
            self.output.startRecording(to: url, recordingDelegate: self)
        }
    }

    func stop() {
        queue.async {
            if self.output.isRecording { self.output.stopRecording() }
            else { DispatchQueue.main.async { self.close() }; self.emit(["type": "done"]) }
        }
    }

    func close() {
        wanted = false
        levelTimer?.invalidate(); levelTimer = nil
        preview?.removeFromSuperview(); preview = nil
        queue.async {
            if self.output.isRecording { return }   // finishing; closes when the file is written
            if self.session.isRunning { self.session.stopRunning() }
        }
    }

    func fileOutput(_ output: AVCaptureFileOutput, didStartRecordingTo fileURL: URL, from connections: [AVCaptureConnection]) {
        emit(["type": "recording"])
        DispatchQueue.main.async { self.preview?.layer.borderColor = UIColor.systemRed.cgColor }
    }

    func fileOutput(_ output: AVCaptureFileOutput, didFinishRecordingTo url: URL, from connections: [AVCaptureConnection], error: Error?) {
        var ok = error == nil
        if let e = error as NSError?, let finished = e.userInfo[AVErrorRecordingSuccessfullyFinishedKey] as? Bool { ok = finished }
        queue.async { if self.session.isRunning { self.session.stopRunning() } }
        DispatchQueue.main.async { self.close() }
        guard ok else { emit(["type": "error", "reason": "record", "message": error?.localizedDescription ?? ""]); return }
        emit(["type": "saving"])
        // upright or wide, as chosen in the Record panel, whichever way the iPad was held: cut from the middle
        if let want = shape {
            cut(url, to: want) { out in
                if let out = out { try? FileManager.default.removeItem(at: url); self.finish(out) } else { self.finish(url) }
            }
            return
        }
        finish(url)
    }

    private func cut(_ url: URL, to want: String, done: @escaping (URL?) -> Void) {
        let asset = AVURLAsset(url: url)
        guard let track = asset.tracks(withMediaType: .video).first else { done(nil); return }
        let t = track.preferredTransform
        let box = CGRect(origin: .zero, size: track.naturalSize).applying(t)
        let W = abs(box.width), H = abs(box.height)
        let wide = want == "landscape"
        if (W > H) == wide || W < 2 || H < 2 { done(nil); return }
        var cw = W, ch = H
        if wide { ch = W * 9 / 16 } else { cw = H * 9 / 16 }
        cw = floor(min(cw, W) / 2) * 2; ch = floor(min(ch, H) / 2) * 2
        let comp = AVMutableVideoComposition()
        comp.renderSize = CGSize(width: cw, height: ch)
        comp.frameDuration = CMTime(value: 1, timescale: 30)
        let ins = AVMutableVideoCompositionInstruction()
        ins.timeRange = CMTimeRange(start: .zero, duration: asset.duration)
        let li = AVMutableVideoCompositionLayerInstruction(assetTrack: track)
        // (the picture turned as the camera recorded it, brought to the corner, then its middle taken)
        let tr = t.concatenating(CGAffineTransform(translationX: -box.minX - (W - cw) / 2, y: -box.minY - (H - ch) / 2))
        li.setTransform(tr, at: .zero)
        ins.layerInstructions = [li]
        comp.instructions = [ins]
        guard let ex = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetHighestQuality) else { done(nil); return }
        let out = url.deletingPathExtension().appendingPathExtension("cut").appendingPathExtension("mov")
        try? FileManager.default.removeItem(at: out)
        ex.outputURL = out
        ex.outputFileType = .mov
        ex.videoComposition = comp
        ex.exportAsynchronously { done(ex.status == .completed ? out : nil) }
    }

    private func finish(_ url: URL) {
        let videoPath = "/__incoming/" + url.lastPathComponent
        let mirror = front
        // The sound as its own file, so the page can draw the waveform and slow it down.
        let audioURL = url.deletingPathExtension().appendingPathExtension("m4a")
        let asset = AVURLAsset(url: url)
        guard let export = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetAppleM4A) else {
            var msg: [String: Any] = ["type": "done", "video": videoPath, "mirror": mirror]
            Self.keep(url, asset: asset, into: &msg)
            emit(msg); return
        }
        export.outputURL = audioURL
        export.outputFileType = .m4a
        export.exportAsynchronously {
            var msg: [String: Any] = ["type": "done", "video": videoPath, "mirror": mirror]
            if export.status == .completed { msg["audio"] = "/__incoming/" + audioURL.lastPathComponent }
            Self.keep(url, asset: asset, into: &msg)
            self.emit(msg)
        }
    }
    // The video recorded is kept where Recordings keep their videos (/__media/…), as a file played
    // from there in parts — never copied whole into the page's storage, where a few minutes of video
    // used all the memory and the video stopped. With a small picture of it for the list, and its length.
    static func keep(_ url: URL, asset: AVURLAsset, into msg: inout [String: Any]) {
        let gen = AVAssetImageGenerator(asset: asset)
        gen.appliesPreferredTrackTransform = true
        gen.maximumSize = CGSize(width: 480, height: 480)
        let at = CMTime(seconds: min(0.5, max(0, CMTimeGetSeconds(asset.duration) / 2)), preferredTimescale: 600)
        if let cg = try? gen.copyCGImage(at: at, actualTime: nil), let jpg = UIImage(cgImage: cg).jpegData(compressionQuality: 0.75) {
            let t = incomingDir.appendingPathComponent("thumb-" + UUID().uuidString + ".jpg")
            if (try? jpg.write(to: t)) != nil { msg["thumb"] = "/__incoming/" + t.lastPathComponent }
        }
        let dur = CMTimeGetSeconds(asset.duration); if dur.isFinite { msg["dur"] = dur }
        let ext = url.pathExtension.isEmpty ? "mov" : url.pathExtension.lowercased()
        let kept = mediaDir.appendingPathComponent("v-" + UUID().uuidString + "." + ext)
        if (try? FileManager.default.moveItem(at: url, to: kept)) != nil {
            msg["video"] = "/__media/" + kept.lastPathComponent; msg["media"] = 1
            if let sz = (try? FileManager.default.attributesOfItem(atPath: kept.path))?[.size] as? NSNumber { msg["size"] = sz.int64Value }
        }
    }

    // MARK: preview and level
    /// the picture on the screen, made only when it is not there already (a camera swapped keeps it)
    private func showPreviewIfNeeded() {
        if let v = preview, v.superview != nil, v.previewLayer.session === session {
            if let r = panel { v.frame = r }
            return
        }
        showPreview()
    }
    private func showPreview() {
        guard let host = host else { return }
        preview?.removeFromSuperview()
        if let r = panel {
            // the Record panel's picture: exactly where the panel keeps its place for it
            let v = PreviewView(frame: r)
            v.previewLayer.session = session
            v.previewLayer.videoGravity = .resizeAspectFill
            v.layer.cornerRadius = 16
            v.layer.masksToBounds = true
            v.isUserInteractionEnabled = false
            host.addSubview(v)
            preview = v
            orientationChanged()
            return
        }
        let landscape = host.bounds.width > host.bounds.height
        let w: CGFloat = landscape ? 220 : 168, h: CGFloat = landscape ? 165 : 224
        let v = PreviewView(frame: CGRect(x: host.bounds.width - w - 20, y: host.bounds.height - h - 110, width: w, height: h))
        v.previewLayer.session = session
        v.previewLayer.videoGravity = .resizeAspectFill
        v.layer.cornerRadius = 16
        v.layer.masksToBounds = true
        v.layer.borderWidth = 2
        v.layer.borderColor = UIColor.white.withAlphaComponent(0.8).cgColor
        v.autoresizingMask = [.flexibleLeftMargin, .flexibleTopMargin]
        v.addGestureRecognizer(UIPanGestureRecognizer(target: self, action: #selector(drag(_:))))
        host.addSubview(v)
        preview = v
    }

    @objc private func drag(_ g: UIPanGestureRecognizer) {
        guard let v = g.view, let host = host else { return }
        let t = g.translation(in: host)
        var c = CGPoint(x: v.center.x + t.x, y: v.center.y + t.y)
        c.x = min(max(c.x, v.bounds.width / 2 + 8), host.bounds.width - v.bounds.width / 2 - 8)
        c.y = min(max(c.y, v.bounds.height / 2 + 8), host.bounds.height - v.bounds.height / 2 - 8)
        v.center = c
        g.setTranslation(.zero, in: host)
    }

    private var currentOrientation: AVCaptureVideoOrientation {
        switch host?.window?.windowScene?.interfaceOrientation {
        case .landscapeLeft?: return .landscapeLeft
        case .landscapeRight?: return .landscapeRight
        case .portraitUpsideDown?: return .portraitUpsideDown
        default: return .portrait
        }
    }

    func orientationChanged() {
        let o = currentOrientation
        if let c = preview?.previewLayer.connection, c.isVideoOrientationSupported { c.videoOrientation = o }
        queue.async {
            guard !self.output.isRecording, let c = self.output.connection(with: .video), c.isVideoOrientationSupported else { return }
            c.videoOrientation = o
        }
    }

    private func startLevels() {
        levelTimer?.invalidate()
        levelTimer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            self.queue.async {
                guard let c = self.output.connection(with: .audio), let ch = c.audioChannels.first else { return }
                let db = Double(ch.peakHoldLevel)
                DispatchQueue.main.async { self.onEvent?(["type": "level", "db": db]) }
            }
        }
    }

    private func emit(_ message: [String: Any]) {
        DispatchQueue.main.async { self.onEvent?(message) }
    }
}

// Was the last run ended while the app was open (a crash, or iOS closing it for memory)? A marker file
// is there while the app is in front and taken away when it goes to the background; finding it at
// start means the run before did not end normally. Memory warnings and uncaught exceptions are logged
// too (the exception's reason is written right away, before the app goes).
enum StandRunWatch {
    private static let marker = StandLog.dir.appendingPathComponent(".running")
    private static var lastWarning = Date.distantPast
    static func start() {
        if let at = (try? FileManager.default.attributesOfItem(atPath: marker.path))?[.modificationDate] as? Date {
            StandLog.write("the run before ended while the app was open (last sign of life " + ISO8601DateFormatter().string(from: at) + ")")
        }
        set(true)
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in StandRunWatch.set(false) }
        nc.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { _ in StandRunWatch.set(true) }
        nc.addObserver(forName: UIApplication.willTerminateNotification, object: nil, queue: .main) { _ in StandRunWatch.set(false) }
        nc.addObserver(forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: .main) { _ in
            if Date().timeIntervalSince(StandRunWatch.lastWarning) > 5 { StandRunWatch.lastWarning = Date(); StandLog.write("memory warning (\(StandRunWatch.footprintMB()) MB in use)") }
        }
        NSSetUncaughtExceptionHandler { e in
            let line = ISO8601DateFormatter().string(from: Date()) + "  exception: \(e.name.rawValue): \(e.reason ?? "") | " + e.callStackSymbols.prefix(12).joined(separator: " | ") + "\n"
            let url = StandLog.dir.appendingPathComponent("events.log")
            if let h = try? FileHandle(forWritingTo: url) { _ = try? h.seekToEnd(); try? h.write(contentsOf: Data(line.utf8)); try? h.close() }
        }
        // a sign of life every 20 s while open, so the time of the end is known
        Timer.scheduledTimer(withTimeInterval: 20, repeats: true) { _ in
            if UIApplication.shared.applicationState != .background { StandRunWatch.set(true) }
        }
        // the first two minutes, the memory in use every 10 s (an app closed by iOS for memory
        // shows its climb here)
        var n = 0
        Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { t in
            n += 1
            // (every 10 s at first, then once a minute while the app is open: a climb before an end shows)
            if n > 12 && n % 6 != 0 { return }
            if UIApplication.shared.applicationState == .background { return }
            StandLog.write("memory \(StandRunWatch.footprintMB()) MB (\(n * 10) s)")
        }
    }
    private static func set(_ on: Bool) {
        if on { try? Data().write(to: marker) } else { try? FileManager.default.removeItem(at: marker) }
    }
    static func footprintMB() -> Int {
        var info = task_vm_info_data_t(); var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size)
        let r = withUnsafeMutablePointer(to: &info) { $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count) } }
        return r == KERN_SUCCESS ? Int(info.phys_footprint / 1_048_576) : -1
    }
}
