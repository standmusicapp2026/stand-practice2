import UIKit
import AVFoundation
import Vision
import CoreImage.CIFilterBuiltins
import CoreImage

/// The page scanner. A live view with the page outlined. When the page has been held still for
/// seven tenths of a second a ring fills and the page is captured by itself; the shutter button does it at once.
/// Each page is straightened (perspective) and saved as a JPEG; the web review then cleans it.
final class PageScanner: UIViewController, AVCapturePhotoCaptureDelegate, AVCaptureVideoDataOutputSampleBufferDelegate {
    var onFinish: (([URL]) -> Void)?

    static var available: Bool {
        AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) != nil
    }

    private let session = AVCaptureSession()
    private let sessionQueue = DispatchQueue(label: "stand.scan.session")
    private let videoQueue = DispatchQueue(label: "stand.scan.video")
    private let stillOutput = AVCapturePhotoOutput()
    private let videoOutput = AVCaptureVideoDataOutput()
    private lazy var preview = AVCaptureVideoPreviewLayer(session: session)

    private let outline = CAShapeLayer()
    private let ring = CAShapeLayer()
    private let flash = UIView()
    private let hint = UILabel()
    private let counter = UILabel()
    private let shutter = UIButton(type: .custom)
    private let closeButton = UIButton(type: .custom)
    private let doneButton = UIButton(type: .system)

    // detection state (main queue)
    private var quad: [CGPoint]?                 // page corners, upright, normalized, TL TR BR BL
    private var imageSize = CGSize(width: 3, height: 4)
    private var stableSince: CFTimeInterval?
    /// where the page was when it began to stand still, and the pages seen since (to take their mean)
    private var anchor: [CGPoint]?
    private var steadyQuads: [[CGPoint]] = []
    private var lastSeen: CFTimeInterval = 0
    private var recent: [[CGPoint]] = []
    // (another shape seen — the whole open book instead of one page, or the other way — and for how many
    // looks in a row: the outline only goes over to it when it lasts)
    private var pending: [CGPoint]? = nil
    private var pendingCount = 0
    private var noPageSince: CFTimeInterval?
    private var lastCaptured: [CGPoint]?
    private var captureCooldown: CFTimeInterval = 0
    private var inFlight = false

    // detection runs on the video queue; these are only touched there
    private var lastFrame: CFTimeInterval = 0

    private let work = DispatchGroup()
    private var pages: [URL] = []

    private static let ciContext = CIContext()
    /// the pages taken, made ready one after another (their order kept)
    private static let making = DispatchQueue(label: "stand.scan.making", qos: .userInitiated)

    // MARK: view

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        // (the whole of what the camera sees is shown: with the picture filled to the screen its sides
        // were cut off, and a page wholly in the photo had its corners drawn off the screen)
        preview.videoGravity = .resizeAspect
        view.layer.addSublayer(preview)

        outline.fillColor = UIColor.clear.cgColor
        outline.strokeColor = UIColor(red: 0.45, green: 0.95, blue: 0.65, alpha: 1).cgColor
        outline.lineWidth = 3
        outline.lineJoin = .round
        view.layer.addSublayer(outline)

        ring.frame = CGRect(x: 0, y: 0, width: 80, height: 80)
        ring.path = UIBezierPath(arcCenter: CGPoint(x: 40, y: 40), radius: 34, startAngle: -.pi / 2, endAngle: 1.5 * .pi, clockwise: true).cgPath
        ring.fillColor = UIColor.clear.cgColor
        ring.strokeColor = UIColor.white.cgColor
        ring.lineWidth = 5
        ring.lineCap = .round
        ring.strokeEnd = 0
        view.layer.addSublayer(ring)

        let symbol = UIImage(systemName: "xmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 16, weight: .semibold))
        closeButton.setImage(symbol, for: .normal)
        closeButton.tintColor = .white
        closeButton.backgroundColor = UIColor.black.withAlphaComponent(0.45)
        closeButton.layer.cornerRadius = 20
        closeButton.accessibilityLabel = "Close scanner"
        closeButton.addTarget(self, action: #selector(closeTapped), for: .touchUpInside)
        view.addSubview(closeButton)

        doneButton.setTitle("Done", for: .normal)
        doneButton.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        doneButton.tintColor = .white
        doneButton.isEnabled = false
        doneButton.addTarget(self, action: #selector(doneTapped), for: .touchUpInside)
        view.addSubview(doneButton)

        hint.text = PageScanner.say("Show a page to scan")
        hint.textColor = .white
        hint.font = .systemFont(ofSize: 15, weight: .semibold)
        hint.textAlignment = .center
        hint.backgroundColor = UIColor.black.withAlphaComponent(0.45)
        hint.layer.cornerRadius = 14
        hint.clipsToBounds = true
        view.addSubview(hint)

        counter.textColor = .white
        counter.font = .systemFont(ofSize: 14, weight: .semibold)
        counter.textAlignment = .center
        counter.isHidden = true
        view.addSubview(counter)

        shutter.backgroundColor = .white
        shutter.layer.borderWidth = 5
        shutter.layer.borderColor = UIColor(white: 0.85, alpha: 1).cgColor
        shutter.accessibilityLabel = "Scan this page"
        shutter.addTarget(self, action: #selector(shutterTapped), for: .touchUpInside)
        view.addSubview(shutter)

        flash.backgroundColor = .white
        flash.alpha = 0
        flash.isUserInteractionEnabled = false
        view.addSubview(flash)
    }

    override var prefersStatusBarHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        preview.frame = view.bounds
        let top = view.safeAreaInsets.top + 8
        let bottom = view.safeAreaInsets.bottom
        closeButton.frame = CGRect(x: 16, y: top, width: 40, height: 40)
        let dw = doneButton.sizeThatFits(.zero).width + 8
        doneButton.frame = CGRect(x: view.bounds.width - dw - 16, y: top, width: dw, height: 40)
        let hw = min(view.bounds.width - 32, 400)
        hint.frame = CGRect(x: (view.bounds.width - hw) / 2, y: top + 52, width: hw, height: 30)
        shutter.frame = CGRect(x: (view.bounds.width - 76) / 2, y: view.bounds.height - bottom - 40 - 76, width: 76, height: 76)
        shutter.layer.cornerRadius = 38
        counter.frame = CGRect(x: 0, y: shutter.frame.minY - 30, width: view.bounds.width, height: 22)
        flash.frame = view.bounds
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        AVCaptureDevice.requestAccess(for: .video) { ok in
            DispatchQueue.main.async {
                if ok { self.startSession() } else { self.fail("Stand needs the camera to scan pages. You can allow it in Settings.") }
            }
        }
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        sessionQueue.async { if self.session.isRunning { self.session.stopRunning() } }
    }

    // MARK: camera

    private func startSession() {
        sessionQueue.async {
            guard !self.session.isRunning, self.session.inputs.isEmpty else { return }
            self.session.beginConfiguration()
            self.session.sessionPreset = .photo
            guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
                  let input = try? AVCaptureDeviceInput(device: device), self.session.canAddInput(input) else {
                self.session.commitConfiguration()
                DispatchQueue.main.async { self.fail("No camera was found.") }
                return
            }
            self.session.addInput(input)
            if self.session.canAddOutput(self.stillOutput) { self.session.addOutput(self.stillOutput) }
            // (the sharpest, biggest photo the camera can take: small print and bar numbers stay readable)
            self.stillOutput.maxPhotoQualityPrioritization = .quality
            if #available(iOS 16.0, *), let biggest = device.activeFormat.supportedMaxPhotoDimensions.max(by: { $0.width * $0.height < $1.width * $1.height }) {
                self.stillOutput.maxPhotoDimensions = biggest
            }
            self.videoOutput.alwaysDiscardsLateVideoFrames = true
            self.videoOutput.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
            self.videoOutput.setSampleBufferDelegate(self, queue: self.videoQueue)
            if self.session.canAddOutput(self.videoOutput) { self.session.addOutput(self.videoOutput) }
            self.session.commitConfiguration()

            if (try? device.lockForConfiguration()) != nil {
                if device.isFocusModeSupported(.continuousAutoFocus) { device.focusMode = .continuousAutoFocus }
                // (a page is close: focus is looked for near first, and found sooner)
                if device.isAutoFocusRangeRestrictionSupported { device.autoFocusRangeRestriction = .near }
                if device.isSmoothAutoFocusSupported { device.isSmoothAutoFocusEnabled = false }
                if device.isExposureModeSupported(.continuousAutoExposure) { device.exposureMode = .continuousAutoExposure }
                device.unlockForConfiguration()
            }
            self.session.startRunning()
            DispatchQueue.main.async { self.setPreviewUpright() }
        }
    }

    private func setPreviewUpright() {
        guard let connection = preview.connection else { return }
        if #available(iOS 17.0, *) {
            if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
        } else if connection.isVideoOrientationSupported {
            connection.videoOrientation = .portrait
        }
    }

    // MARK: live detection (video queue)

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        let now = CACurrentMediaTime()
        guard now - lastFrame > 0.1, let pixels = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        lastFrame = now
        let w = CVPixelBufferGetWidth(pixels), h = CVPixelBufferGetHeight(pixels)

        let request = VNDetectDocumentSegmentationRequest()
        let handler = VNImageRequestHandler(cvPixelBuffer: pixels, orientation: .right, options: [:])
        try? handler.perform([request])

        var corners: [CGPoint]?
        if let page = request.results?.first, page.confidence > 0.5,
           page.boundingBox.width * page.boundingBox.height > 0.12 {
            corners = PageScanner.oneSheet(of: [page.topLeft, page.topRight, page.bottomRight, page.bottomLeft], handler: handler)
        } else {
            // (a page on a light table, or half in shadow: its edges looked for as a rectangle instead)
            let rect = VNDetectRectanglesRequest()
            rect.minimumAspectRatio = 0.45; rect.maximumAspectRatio = 1; rect.minimumSize = 0.35
            rect.minimumConfidence = 0.6; rect.quadratureTolerance = 25; rect.maximumObservations = 1
            try? handler.perform([rect])
            if let r = rect.results?.first, r.boundingBox.width * r.boundingBox.height > 0.15 {
                corners = [r.topLeft, r.topRight, r.bottomRight, r.bottomLeft]
            }
        }
        // upright image: the buffer is turned a quarter turn
        let upright = CGSize(width: h, height: w)
        // two pages side by side (an open book, a screen) and the camera brought close to one of them —
        // the frame's middle on it, the pages running off the frame: that page alone, cut at the fold
        // between them. (Far away, with both pages whole in the frame, both stay: they are separated after.)
        if let c = corners, let one = PageScanner.pageNearMiddle(of: c, pixels: pixels, upright: upright) { corners = one }
        // (the outline on screen hugging the page's own edges, not Vision's rough one)
        if let c = corners, (UserDefaults.standard.object(forKey: "standEdgeFit") as? Bool ?? true),
           let fit = PageScanner.liveFit(c, pixels: pixels, upright: upright) { corners = fit }
        DispatchQueue.main.async { self.track(corners, upright: upright, now: now) }
    }

    /// The outline (Vision's points, 0…1 from the bottom left of the upright picture) made exact on a
    /// video frame; nil when the edges are not clear or the page runs off the frame.
    static func liveFit(_ q: [CGPoint], pixels: CVPixelBuffer, upright: CGSize) -> [CGPoint]? {
        guard q.count == 4, !q.contains(where: { $0.x < 0.02 || $0.x > 0.98 || $0.y < 0.02 || $0.y > 0.98 }) else { return nil }
        CVPixelBufferLockBaseAddress(pixels, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pixels, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(pixels) else { return nil }
        let bw = CVPixelBufferGetWidth(pixels), bh = CVPixelBufferGetHeight(pixels), bpr = CVPixelBufferGetBytesPerRow(pixels)
        let px = base.assumingMemoryBound(to: UInt8.self)
        let W = upright.width, H = upright.height
        // (the buffer lies a quarter turn to the right: a point X, Y of the upright picture, from its top
        // left, is the buffer's column Y and row bh − 1 − X)
        func at(_ bx: Int, _ by: Int) -> Float { let o = by * bpr + bx * 4; return Float(px[o]) * 0.11 + Float(px[o + 1]) * 0.59 + Float(px[o + 2]) * 0.30 }
        let lum: (CGFloat, CGFloat) -> Float? = { X, Y in
            let fx = Y, fy = CGFloat(bh - 1) - X
            guard fx >= 0, fy >= 0, fx < CGFloat(bw - 1), fy < CGFloat(bh - 1) else { return nil }
            let x0 = Int(fx), y0 = Int(fy), ax = Float(fx - CGFloat(x0)), ay = Float(fy - CGFloat(y0))
            return at(x0, y0) * (1 - ax) * (1 - ay) + at(x0 + 1, y0) * ax * (1 - ay) + at(x0, y0 + 1) * (1 - ax) * ay + at(x0 + 1, y0 + 1) * ax * ay
        }
        let tl = q.map { CGPoint(x: $0.x * W, y: (1 - $0.y) * H) }
        guard let fit = edgeFit(tl, width: W, height: H, lum: lum) else { return nil }
        return fit.map { CGPoint(x: $0.x / W, y: 1 - $0.y / H) }
    }

    /// The page under the frame's middle when the camera is close to one page of two: the outline wider
    /// than tall or near it, reaching the frame's edge, and a fold found between the pages (a narrow
    /// darker band down the outline, as the gutter of a book or the line between two pages on a screen).
    static func pageNearMiddle(of q: [CGPoint], pixels: CVPixelBuffer, upright: CGSize) -> [CGPoint]? {
        let W = upright.width, H = upright.height
        func len(_ a: CGPoint, _ b: CGPoint) -> CGFloat { hypot((a.x - b.x) * W, (a.y - b.y) * H) }
        let wide = (len(q[0], q[1]) + len(q[3], q[2])) / 2, tall = (len(q[0], q[3]) + len(q[1], q[2])) / 2
        guard tall > 0, wide / tall > 0.95 else { return nil }
        let atEdge = q.contains { $0.x < 0.025 || $0.x > 0.975 || $0.y < 0.025 || $0.y > 0.975 }
        guard atEdge else { return nil }
        CVPixelBufferLockBaseAddress(pixels, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pixels, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(pixels) else { return nil }
        let bw = CVPixelBufferGetWidth(pixels), bh = CVPixelBufferGetHeight(pixels), bpr = CVPixelBufferGetBytesPerRow(pixels)
        let px = base.assumingMemoryBound(to: UInt8.self)
        // (a point of the upright picture, Vision's way — 0…1, from the bottom left — read in the buffer,
        // which lies a quarter turn to the right: its rows run across the upright picture)
        func light(_ p: CGPoint) -> Float {
            let bx = min(bw - 1, max(0, Int((1 - p.y) * CGFloat(bw)))), by = min(bh - 1, max(0, bh - 1 - Int(p.x * CGFloat(bh))))
            let o = by * bpr + bx * 4
            return Float(px[o]) * 0.11 + Float(px[o + 1]) * 0.59 + Float(px[o + 2]) * 0.30
        }
        func lerp(_ a: CGPoint, _ b: CGPoint, _ t: CGFloat) -> CGPoint { CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t) }
        // the light down the outline, column by column across it (top edge q0→q1, bottom q3→q2)
        let n = 120
        var col = [Float](repeating: 0, count: n + 1)
        for i in 0...n {
            let s = CGFloat(i) / CGFloat(n), top = lerp(q[0], q[1], s), bot = lerp(q[3], q[2], s)
            var sum: Float = 0
            for k in 0..<40 { sum += light(lerp(top, bot, 0.08 + 0.84 * CGFloat(k) / 39)) }
            col[i] = sum / 40
        }
        let paper = col.sorted()[col.count * 3 / 4]
        guard paper > 60 else { return nil }
        var best = -1, bestDepth: Float = paper * 0.035
        for i in 18...(n - 18) {
            let left = (i - 8...i - 3).map { col[$0] }.reduce(0, +) / 6, right = (i + 3...i + 8).map { col[$0] }.reduce(0, +) / 6
            let here = (i - 1...i + 1).map { col[$0] }.min() ?? col[i]
            let depth = min(left, right) - here
            if depth > bestDepth { bestDepth = depth; best = i }
        }
        guard best > 0 else { return nil }
        let g = CGFloat(best) / CGFloat(n)
        let mt = lerp(q[0], q[1], g), mb = lerp(q[3], q[2], g)
        let leftPage = [q[0], mt, mb, q[3]], rightPage = [mt, q[1], q[2], mb]
        // (the page the frame's middle is on)
        let midX = (mt.x + mb.x) / 2
        return midX > 0.5 ? leftPage : rightPage
    }

    // MARK: steady-page logic (main queue)

    private func track(_ corners: [CGPoint]?, upright: CGSize, now: CFTimeInterval) {
        imageSize = upright
        guard let raw = corners else {
            // (one look that missed the page does not take the outline away: only half a second without it)
            if quad != nil, now - lastSeen < 0.5 { return }
            quad = nil
            recent = []
            pending = nil; pendingCount = 0
            stableSince = nil
            anchor = nil
            steadyQuads = []
            outline.path = nil
            ring.removeAnimation(forKey: "ring")
            ring.strokeEnd = 0
            if noPageSince == nil { noPageSince = now }
            if let gone = noPageSince, now - gone > 1 { lastCaptured = nil }
            setHint(inFlight ? nil : PageScanner.say("Show a page to scan"))
            return
        }
        noPageSince = nil
        lastSeen = now

        // (the same page, or another shape? The camera's finding flickers between the whole open book and
        // one of its pages, or the page and the screen around it: the outline stays with what it shows
        // and goes over to another shape only when that is seen three looks in a row — 0.3 s)
        if let q = quad, !samePage(q, raw) {
            if let p = pending, samePage(p, raw) { pendingCount += 1 } else { pending = raw; pendingCount = 1 }
            if pendingCount < 3 { return }
            recent = []; quad = nil; anchor = nil; stableSince = nil; steadyQuads = []
        }
        pending = nil; pendingCount = 0

        // (each corner the middle one of the last five looks: a look that jumps — the page taken for a
        // moment as a part of it, or with the table — is never followed)
        recent.append(raw); if recent.count > 7 { recent.removeFirst() }
        let med: [CGPoint] = recent.count < 3 ? raw : (0..<4).map { i in
            let xs = recent.map { $0[i].x }.sorted(), ys = recent.map { $0[i].y }.sorted()
            return CGPoint(x: xs[xs.count / 2], y: ys[ys.count / 2])
        }
        // (the outline follows the page smoothly: a tremble smaller than a few pixels is not followed at
        // all, small moves calmly, a real move at once)
        let moved = quad.map { distance($0, med) } ?? 1
        // (steadier: a tremble under about a hundredth of the picture is not followed, a small move eased)
        let follow: CGFloat = moved > 0.12 ? 1 : moved < 0.009 ? 0 : max(0.12, min(1, moved * 4))
        let c = med
        let shown: [CGPoint] = quad.map { q in zip(q, c).map { CGPoint(x: $0.x + ($1.x - $0.x) * follow, y: $0.y + ($1.y - $0.y) * follow) } } ?? c
        quad = shown

        // (a page running out of the picture — the camera too close, or only a part of the page seen: its
        // outline drawn inside the picture, amber and dashed, never along the screen's edges; no photo
        // taken, and asked to move back so that the whole page is seen)
        let cut = c.contains { $0.x < 0.012 || $0.x > 0.988 || $0.y < 0.012 || $0.y > 0.988 }
        let path = UIBezierPath()
        let points = (cut ? shown.map { CGPoint(x: min(0.97, max(0.03, $0.x)), y: min(0.97, max(0.03, $0.y))) } : shown).map(toView)
        path.move(to: points[0])
        for p in points.dropFirst() { path.addLine(to: p) }
        path.close()
        let centre = CGPoint(x: points.map(\.x).reduce(0, +) / 4, y: points.map(\.y).reduce(0, +) / 4)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        outline.path = path.cgPath
        outline.strokeColor = cut ? UIColor(red: 1, green: 0.78, blue: 0.3, alpha: 1).cgColor : UIColor(red: 0.45, green: 0.95, blue: 0.65, alpha: 1).cgColor
        outline.lineDashPattern = cut ? [10, 8] : nil
        ring.position = centre
        CATransaction.commit()
        if cut {
            anchor = nil; stableSince = nil; steadyQuads = []
            ring.removeAnimation(forKey: "ring"); ring.strokeEnd = 0
            if !inFlight { setHint(PageScanner.say("Move back a little: the whole page")) }
            return
        }

        // standing still: the page stays near where it was when it began to stand still (a slow drift
        // of the hand counts too, not only a jump from one look to the next)
        if anchor == nil || distance(anchor!, c) > 0.018 || stableSince == nil {
            anchor = c
            steadyQuads = []
            stableSince = now
            ring.removeAnimation(forKey: "ring")
            ring.strokeEnd = 0
            let grow = CABasicAnimation(keyPath: "strokeEnd")
            grow.fromValue = 0
            grow.toValue = 1
            grow.duration = 0.8
            grow.timingFunction = CAMediaTimingFunction(name: .linear)
            grow.fillMode = .forwards
            grow.isRemovedOnCompletion = false
            ring.add(grow, forKey: "ring")
        }
        steadyQuads.append(c)

        let steady = now - (stableSince ?? now)
        let isNewPage = lastCaptured.map { distance($0, c) > 0.06 } ?? true
        if steady >= 0.8, steadyQuads.count >= 5, now > captureCooldown, isNewPage, !inFlight {
            lastCaptured = c
            captureCooldown = now + 1.0
            shoot()
            return
        }
        if !isNewPage && !inFlight {
            setHint(PageScanner.say("Got it. Turn the page for the next one"))
        } else if isSpread(c) {
            // (two pages side by side, an open book or a screen: both taken, made two pages after)
            setHint(PageScanner.say("Two pages: Stand separates them after"))
        } else {
            setHint(PageScanner.say(steady > 0.25 ? "Hold still…" : "Page found"))
        }
    }

    /// wider than tall, as two pages side by side are (one page is taller than wide)
    private func isSpread(_ q: [CGPoint]) -> Bool {
        let W = imageSize.width, H = imageSize.height
        func len(_ a: CGPoint, _ b: CGPoint) -> CGFloat { hypot((a.x - b.x) * W, (a.y - b.y) * H) }
        let w = (len(q[0], q[1]) + len(q[3], q[2])) / 2, h = (len(q[0], q[3]) + len(q[1], q[2])) / 2
        return h > 0 && w / h > 1.15
    }

    /// The scanner's few words in the language of the device (the app's own words live in its web part).
    static func say(_ en: String) -> String {
        let code = (Locale.preferredLanguages.first ?? "en").lowercased()
        let lang = code.hasPrefix("pt-br") ? "pt-BR" : code.hasPrefix("pt") ? "pt-PT" : code.hasPrefix("zh") ? "zh" : String(code.prefix(2))
        let T: [String: [String: String]] = [
            "Show a page to scan": ["pt-PT": "Mostre uma página", "pt-BR": "Mostre uma página", "es": "Muestre una página", "fr": "Montrez une page", "de": "Zeigen Sie eine Seite", "it": "Inquadri una pagina", "nl": "Toon een pagina", "pl": "Pokaż stronę", "ru": "Покажите страницу", "ja": "ページを映してください", "zh": "请对准一页", "ko": "페이지를 비춰 주세요"],
            "Page found": ["pt-PT": "Página encontrada", "pt-BR": "Página encontrada", "es": "Página encontrada", "fr": "Page trouvée", "de": "Seite gefunden", "it": "Pagina trovata", "nl": "Pagina gevonden", "pl": "Znaleziono stronę", "ru": "Страница найдена", "ja": "ページを検出", "zh": "已找到页面", "ko": "페이지 찾음"],
            "Hold still…": ["pt-PT": "Não mexa…", "pt-BR": "Não mexa…", "es": "No se mueva…", "fr": "Ne bougez pas…", "de": "Ruhig halten…", "it": "Stia fermo…", "nl": "Stil houden…", "pl": "Nie ruszaj…", "ru": "Не двигайтесь…", "ja": "そのまま…", "zh": "保持不动…", "ko": "움직이지 마세요…"],
            "Got it. Turn the page for the next one": ["pt-PT": "Feito. Vire a página", "pt-BR": "Feito. Vire a página", "es": "Hecho. Pase la página", "fr": "C’est fait. Tournez la page", "de": "Fertig. Umblättern", "it": "Fatto. Volti pagina", "nl": "Klaar. Sla de pagina om", "pl": "Gotowe. Przewróć stronę", "ru": "Готово. Переверните страницу", "ja": "完了。ページをめくってください", "zh": "完成。请翻页", "ko": "완료. 페이지를 넘기세요"],
            "Move back a little: the whole page": ["pt-PT": "Afaste um pouco: a página toda", "pt-BR": "Afaste um pouco: a página inteira", "es": "Aléjese un poco: la página entera", "fr": "Reculez un peu : toute la page", "de": "Etwas weiter weg: die ganze Seite", "it": "Si allontani un po’: tutta la pagina", "nl": "Iets verder weg: de hele pagina", "pl": "Odsuń się: cała strona", "ru": "Отойдите: вся страница", "ja": "少し離して：ページ全体を", "zh": "稍微拿远：整页入框", "ko": "조금 뒤로: 페이지 전체"],
            "Two pages: Stand separates them after": ["pt-PT": "Duas páginas: o Stand separa-as depois", "pt-BR": "Duas páginas: o Stand separa depois", "es": "Dos páginas: Stand las separa después", "fr": "Deux pages : Stand les sépare ensuite", "de": "Zwei Seiten: Stand trennt sie danach", "it": "Due pagine: Stand le separa dopo", "nl": "Twee pagina’s: Stand splitst ze daarna", "pl": "Dwie strony: Stand rozdzieli je potem", "ru": "Две страницы: Stand разделит их потом", "ja": "2ページ:あとで分けます", "zh": "两页:稍后自动分开", "ko": "두 페이지: 나중에 나눕니다"],
        ]
        return T[en]?[lang] ?? en
    }

    /// the page's corners as the mean of the looks while it stood still (each look trembles a little)
    private func meanQuad() -> [CGPoint]? {
        guard steadyQuads.count >= 3 else { return quad }
        let n = CGFloat(steadyQuads.count)
        return (0..<4).map { i in CGPoint(x: steadyQuads.map { $0[i].x }.reduce(0, +) / n, y: steadyQuads.map { $0[i].y }.reduce(0, +) / n) }
    }

    private func setHint(_ text: String?) {
        guard let text else { return }
        if hint.text != text { hint.text = text }
    }

    // MARK: capture

    @objc private func shutterTapped() {
        shoot()
    }

    private func shoot() {
        guard !inFlight, session.isRunning else { return }
        inFlight = true
        work.enter()
        shotFrom = outline.path?.boundingBox
        shotQuad = meanQuad()
        flashNow()
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        let settings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
        if #available(iOS 16.0, *) { settings.maxPhotoDimensions = stillOutput.maxPhotoDimensions }
        // (the camera's best: small print and thin lines come out sharper; the next page waits a moment longer)
        settings.photoQualityPrioritization = .quality
        stillOutput.capturePhoto(with: settings, delegate: self)
    }

    func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
        let data = error == nil ? photo.fileDataRepresentation() : nil
        let hint = shotQuad
        // (the next page can be taken at once: the one just taken is made ready meanwhile, the pages
        // one after another in the order they were taken)
        DispatchQueue.main.async { self.inFlight = false }
        PageScanner.making.async {
            let url = data.flatMap { PageScanner.straighten($0, hint: hint) }
            DispatchQueue.main.async {
                if let url {
                    self.pages.append(url)
                    self.showPage(url)
                    self.counter.isHidden = false
                    self.counter.text = self.pages.count == 1 ? "1 page" : "\(self.pages.count) pages"
                    self.doneButton.isEnabled = true
                    self.setHint("Got it. Turn the page for the next one")
                }
                self.work.leave()
            }
        }
    }

    /// Straightens the page (perspective), keeps it sharp and writes a JPEG into the incoming folder.
    /// Two or three sheets lying side by side are found as one "document": the sheets inside it are
    /// looked for as rectangles of a page's shape, and when there are two or more, only the one nearest
    /// the middle of the picture (where the camera is aimed) is kept.
    static func oneSheet(of doc: [CGPoint], handler: VNImageRequestHandler) -> [CGPoint] {
        func area(_ q: [CGPoint]) -> CGFloat {
            var a: CGFloat = 0
            for i in 0..<4 { let p = q[i], n = q[(i + 1) % 4]; a += p.x * n.y - n.x * p.y }
            return abs(a) / 2
        }
        let whole = area(doc)
        guard whole > 0.2 else { return doc }
        let rect = VNDetectRectanglesRequest()
        rect.minimumAspectRatio = 0.5; rect.maximumAspectRatio = 0.9; rect.minimumSize = 0.2
        rect.minimumConfidence = 0.55; rect.quadratureTolerance = 20; rect.maximumObservations = 6
        try? handler.perform([rect])
        let xs = doc.map { $0.x }, ys = doc.map { $0.y }
        let box = CGRect(x: xs.min()! - 0.03, y: ys.min()! - 0.03, width: xs.max()! - xs.min()! + 0.06, height: ys.max()! - ys.min()! + 0.06)
        var sheets: [[CGPoint]] = []
        for r in rect.results ?? [] {
            let q = [r.topLeft, r.topRight, r.bottomRight, r.bottomLeft], a = area(q)
            // a sheet: inside the document, a good part of it, but clearly not all of it
            guard a > whole * 0.22, a < whole * 0.72, q.allSatisfy({ box.contains($0) }) else { continue }
            let c = CGPoint(x: q.map { $0.x }.reduce(0, +) / 4, y: q.map { $0.y }.reduce(0, +) / 4)
            // (not the same sheet twice)
            if sheets.contains(where: { s in let d = CGPoint(x: s.map { $0.x }.reduce(0, +) / 4, y: s.map { $0.y }.reduce(0, +) / 4); return hypot(d.x - c.x, d.y - c.y) < 0.12 }) { continue }
            sheets.append(q)
        }
        guard sheets.count >= 2 else { return doc }
        // (together they must make up most of the document: two sheets, not a sheet and a box drawn on it)
        guard sheets.map(area).reduce(0, +) > whole * 0.75 else { return doc }
        return sheets.min(by: { a, b in
            let ca = CGPoint(x: a.map { $0.x }.reduce(0, +) / 4, y: a.map { $0.y }.reduce(0, +) / 4)
            let cb = CGPoint(x: b.map { $0.x }.reduce(0, +) / 4, y: b.map { $0.y }.reduce(0, +) / 4)
            return hypot(ca.x - 0.5, ca.y - 0.5) < hypot(cb.x - 0.5, cb.y - 0.5)
        }) ?? doc
    }

    /// The rectangle in the photo whose corners each lie close to these (a page's edges, sharper than
    /// the first finding); these as they are when there is none.
    static func refine(_ q: [CGPoint], handler: VNImageRequestHandler) -> [CGPoint] {
        let rect = VNDetectRectanglesRequest()
        rect.minimumAspectRatio = 0.3; rect.maximumAspectRatio = 1; rect.minimumSize = 0.25
        rect.minimumConfidence = 0.5; rect.quadratureTolerance = 30; rect.maximumObservations = 8
        try? handler.perform([rect])
        // (only a rectangle hugging these closely and of the same size: a looser one was often another
        // edge near the page — the screen or the table, or the page beside it in an open book — and the
        // page came out leaning, with a strip of something else)
        func area(_ c: [CGPoint]) -> CGFloat { var a: CGFloat = 0; for i in 0..<4 { let p = c[i], n = c[(i + 1) % 4]; a += p.x * n.y - n.x * p.y }; return abs(a) / 2 }
        var best: [CGPoint]? = nil, bestD: CGFloat = 0.015
        for r in rect.results ?? [] {
            let c = [r.topLeft, r.topRight, r.bottomRight, r.bottomLeft]
            let d = zip(q, c).map { hypot($0.x - $1.x, $0.y - $1.y) }.max() ?? 1
            let ratio = area(c) / max(area(q), 0.0001)
            if d < bestD, ratio > 0.94, ratio < 1.06 { bestD = d; best = c }
        }
        return best ?? q
    }


    // MARK: exact corners and the page's true shape

    /// Corners made exact from a rough outline (TL TR BR BL, in pixels of an upright picture W × H, from
    /// its top left): along each side the page's edge is looked for across it — the outermost strong
    /// change of light, the music inside making stronger ones further in — a straight line is fitted
    /// through those points (the stray ones dropped) and the corners are where the lines cross.
    /// Nil when the edges are not clear (the outline is then kept as it is). Measured on 70 photos of
    /// pages (tables dark, light and wooden, shadows, tilted up to 28°): corners off by 1.6 % of the
    /// width on average came to 0.1 %.
    static func edgeFit(_ q: [CGPoint], width W: CGFloat, height H: CGFloat, lum: (CGFloat, CGFloat) -> Float?) -> [CGPoint]? {
        guard q.count == 4 else { return nil }
        let S = max(4, Int(0.03 * hypot(W, H))), n = 48
        let c = CGPoint(x: q.map { $0.x }.reduce(0, +) / 4, y: q.map { $0.y }.reduce(0, +) / 4)
        var lines: [(m: CGPoint, d: CGPoint)] = []
        for i in 0..<4 {
            let a = q[i], b = q[(i + 1) % 4]
            let dx = b.x - a.x, dy = b.y - a.y, L = hypot(dx, dy)
            guard L > 8 else { return nil }
            var nx = -dy / L, ny = dx / L
            if nx * (c.x - a.x) + ny * (c.y - a.y) < 0 { nx = -nx; ny = -ny }   // (into the page)
            var pts: [CGPoint] = [], signs: [Int] = []
            for j in 0..<n {
                let s = 0.1 + 0.8 * CGFloat(j) / CGFloat(n - 1)
                let p0 = CGPoint(x: a.x + dx * s, y: a.y + dy * s)
                var prof = [Float?](repeating: nil, count: 2 * S + 1)
                for k in -S...S { prof[k + S] = lum(p0.x + nx * CGFloat(k), p0.y + ny * CGFloat(k)) }
                var grs = [Float](repeating: 0, count: prof.count)
                for k in 1..<(prof.count - 1) { if let u = prof[k + 1], let v = prof[k - 1] { grs[k] = u - v } }
                let top = grs.map { abs($0) }.max() ?? 0
                var best: Int? = nil, bv: Float = 0
                for k in 1..<(prof.count - 1) {
                    let g = abs(grs[k])
                    if g >= 0.35 * top, g >= abs(grs[k - 1]), g >= abs(grs[k + 1]) { bv = grs[k]; best = k - S; break }
                }
                if let bb = best, abs(bv) > 6 { pts.append(CGPoint(x: p0.x + nx * CGFloat(bb), y: p0.y + ny * CGFloat(bb))); signs.append(bv > 0 ? 1 : -1) }
            }
            // (one kind of edge: brighter inside, as most points say — or darker, on a white table)
            let major = signs.filter { $0 > 0 }.count >= signs.filter { $0 < 0 }.count ? 1 : -1
            let P = zip(pts, signs).filter { $0.1 == major }.map { $0.0 }
            guard P.count >= n * 3 / 10 else { return nil }
            var keep = [Bool](repeating: true, count: P.count)
            var m = CGPoint.zero, d = CGPoint(x: 1, y: 0)
            for _ in 0..<4 {
                let K = zip(P, keep).filter { $0.1 }.map { $0.0 }
                guard K.count >= n / 4 else { return nil }
                m = CGPoint(x: K.map { $0.x }.reduce(0, +) / CGFloat(K.count), y: K.map { $0.y }.reduce(0, +) / CGFloat(K.count))
                var sxx: CGFloat = 0, sxy: CGFloat = 0, syy: CGFloat = 0
                for p in K { let u = p.x - m.x, v = p.y - m.y; sxx += u * u; sxy += u * v; syy += v * v }
                let th = 0.5 * atan2(2 * sxy, sxx - syy)
                d = CGPoint(x: cos(th), y: sin(th))
                let r = P.map { abs(($0.x - m.x) * -d.y + ($0.y - m.y) * d.x) }
                let rk = zip(r, keep).filter { $0.1 }.map { $0.0 }.sorted()
                let tol = max(1.5, rk[rk.count / 2] * 2.5)
                keep = r.map { $0 <= tol }
            }
            lines.append((m, d))
        }
        var out: [CGPoint] = []
        for i in 0..<4 {
            let (m1, d1) = lines[i], (m0, d0) = lines[(i + 3) % 4]
            let det = -d0.x * d1.y + d1.x * d0.y
            guard abs(det) > 1e-6 else { return nil }
            let rx = m1.x - m0.x, ry = m1.y - m0.y
            let s0 = (-rx * d1.y + d1.x * ry) / det
            out.append(CGPoint(x: m0.x + d0.x * s0, y: m0.y + d0.y * s0))
        }
        // (a corner moving further than the search reached is a mistake)
        for i in 0..<4 where hypot(out[i].x - q[i].x, out[i].y - q[i].y) > CGFloat(S) * 1.5 { return nil }
        return out
    }

    /// The page's real height over its width (TL→TR being its width), from its corners as the camera saw
    /// them (TL TR BR BL in pixels of the upright photo, from its top left) and the camera's focal length
    /// in pixels (Zhang and He, "whiteboard scanning"). Straightening alone gives the page the shape of
    /// the outline, a few hundredths too short or too wide when the phone was tilted (up to 8 %).
    static func trueAspect(_ q: [CGPoint], width W: CGFloat, height H: CGFloat, focal: CGFloat?) -> CGFloat? {
        let u0 = W / 2, v0 = H / 2
        let P = q.map { [Double($0.x - u0), Double($0.y - v0), 1.0] }
        let m1 = P[0], m2 = P[1], m4 = P[2], m3 = P[3]
        func cross(_ a: [Double], _ b: [Double]) -> [Double] { [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
        func dot(_ a: [Double], _ b: [Double]) -> Double { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
        let d2 = dot(cross(m2, m4), m3), d3 = dot(cross(m3, m4), m2)
        guard abs(d2) > 1e-9, abs(d3) > 1e-9 else { return nil }
        let k2 = dot(cross(m1, m4), m3) / d2, k3 = dot(cross(m1, m4), m2) / d3
        let n2 = (0..<3).map { k2 * m2[$0] - m1[$0] }, n3 = (0..<3).map { k3 * m3[$0] - m1[$0] }
        var f2: Double
        if let f = focal { f2 = Double(f * f) } else {
            let den = n2[2] * n3[2]
            guard abs(den) > 1e-9 else { return nil }
            f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / den
            let M = Double(max(W, H))
            guard f2 > (0.3 * M) * (0.3 * M), f2 < (6 * M) * (6 * M) else { return nil }
        }
        let wr = (n2[0] * n2[0] + n2[1] * n2[1]) / f2 + n2[2] * n2[2], hr = (n3[0] * n3[0] + n3[1] * n3[1]) / f2 + n3[2] * n3[2]
        guard wr > 0, hr > 0 else { return nil }
        return CGFloat(sqrt(hr / wr))
    }
    /// the shapes of printed music paper (height over width): A4 (and every A and B size), Letter, the
    /// 9 × 12 inch concert size, Tabloid, Legal — a shape this close to one is that paper
    static func snapToPaper(_ a: CGFloat) -> CGFloat {
        let tall = a >= 1, r = tall ? a : 1 / a
        let papers: [CGFloat] = [1.4142, 1.2941, 1.3333, 1.5455, 1.6471]
        let near = papers.min(by: { abs($0 / r - 1) < abs($1 / r - 1) })!
        let s = abs(near / r - 1) < 0.03 ? near : r
        return tall ? s : 1 / s
    }

    private static func straighten(_ data: Data, hint: [CGPoint]? = nil) -> URL? {
        guard var image = CIImage(data: data, options: [.applyOrientationProperty: true]) else { return nil }
        let box = image.extent
        let request = VNDetectDocumentSegmentationRequest()
        let handler = VNImageRequestHandler(ciImage: image, options: [:])
        try? handler.perform([request])
        var found: VNRectangleObservation? = request.results?.first.flatMap { $0.confidence > 0.3 ? $0 : nil }
        // (the outline seen on the screen a moment before is the page too: when the photo's own finding
        // is much smaller than it — a part of the page taken for all of it — the outline is kept)
        var corners: [CGPoint]? = found.map { PageScanner.oneSheet(of: [$0.topLeft, $0.topRight, $0.bottomRight, $0.bottomLeft], handler: handler) }
        if let h = hint, h.count == 4 {
            func area(_ q: [CGPoint]) -> CGFloat {
                var a: CGFloat = 0
                for i in 0..<4 { let p = q[i], n = q[(i + 1) % 4]; a += p.x * n.y - n.x * p.y }
                return abs(a) / 2
            }
            if let c = corners, area(c) >= area(h) * 0.8 {
                // (the outline on the screen was one sheet and the photo found more — two pages of an open
                // book, or the page with the screen or the table around it: the sheet that was shown)
                if area(c) > area(h) * 1.25, area(h) > 0.12 { corners = h; found = nil }
            } else if area(h) > 0.12 { corners = h; found = nil }
        }
        if corners == nil {
            // (the page's edges as a rectangle, when the page itself was not made out)
            let rect = VNDetectRectanglesRequest()
            rect.minimumAspectRatio = 0.45; rect.maximumAspectRatio = 1; rect.minimumSize = 0.35
            rect.minimumConfidence = 0.6; rect.quadratureTolerance = 25; rect.maximumObservations = 1
            try? handler.perform([rect])
            found = rect.results?.first
            corners = found.map { [$0.topLeft, $0.topRight, $0.bottomRight, $0.bottomLeft] }
        }
        // (the corners made exact: the page's own edges in the photo, found as a rectangle close to them —
        // the first finding is rough, a hundredth out leaves the page leaning or narrower at one end)
        if let c = corners, c.count == 4 { corners = PageScanner.refine(c, handler: handler) }
        // (then exact to the pixel: the page's own edges followed along each side, in a small grey copy)
        var shape: CGFloat? = nil
        if let c = corners, c.count == 4, (UserDefaults.standard.object(forKey: "standEdgeFit") as? Bool ?? true) {
            let k = min(1, 1200 / max(box.width, box.height))
            let gw = Int(box.width * k), gh = Int(box.height * k)
            let small = image.transformed(by: CGAffineTransform(scaleX: k, y: k)).clampedToExtent()
                .applyingGaussianBlur(sigma: 1.2).cropped(to: CGRect(x: box.minX * k, y: box.minY * k, width: CGFloat(gw), height: CGFloat(gh)))
            if gw > 64, gh > 64, let cg = ciContext.createCGImage(small, from: small.extent),
               let ctx = CGContext(data: nil, width: gw, height: gh, bitsPerComponent: 8, bytesPerRow: gw, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) {
                ctx.draw(cg, in: CGRect(x: 0, y: 0, width: gw, height: gh))
                if let data = ctx.data {
                    let px = data.assumingMemoryBound(to: UInt8.self)
                    // (light at a point, from the top left, between pixels)
                    let lum: (CGFloat, CGFloat) -> Float? = { x, y in
                        guard x >= 0, y >= 0, x < CGFloat(gw - 1), y < CGFloat(gh - 1) else { return nil }
                        let x0 = Int(x), y0 = Int(y), fx = Float(x - CGFloat(x0)), fy = Float(y - CGFloat(y0))
                        let a = Float(px[y0 * gw + x0]), b = Float(px[y0 * gw + x0 + 1]), c2 = Float(px[(y0 + 1) * gw + x0]), d = Float(px[(y0 + 1) * gw + x0 + 1])
                        return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c2 * (1 - fx) * fy + d * fx * fy
                    }
                    // (Vision's points: 0…1 from the bottom left; here: pixels from the top left)
                    let tl = c.map { CGPoint(x: $0.x * CGFloat(gw), y: (1 - $0.y) * CGFloat(gh)) }
                    let fit = PageScanner.edgeFit(tl, width: CGFloat(gw), height: CGFloat(gh), lum: lum) ?? tl
                    if fit != tl { corners = fit.map { CGPoint(x: $0.x / CGFloat(gw), y: 1 - $0.y / CGFloat(gh)) } }
                    // the page's true shape: from the camera's focal length (in the photo's own data) when known
                    var focal: CGFloat? = nil
                    if let exif = image.properties[kCGImagePropertyExifDictionary as String] as? [String: Any],
                       let f35 = exif[kCGImagePropertyExifFocalLenIn35mmFilm as String] as? Double, f35 > 8, f35 < 400 {
                        focal = CGFloat(f35 / 43.27) * hypot(CGFloat(gw), CGFloat(gh))
                    }
                    if let a = PageScanner.trueAspect(fit, width: CGFloat(gw), height: CGFloat(gh), focal: focal) {
                        // (the outline's own shape, to check against: a true shape far from it is a bad reading)
                        let side = { (i: Int) in hypot(fit[(i + 1) % 4].x - fit[i].x, fit[(i + 1) % 4].y - fit[i].y) }
                        let plain = (side(1) + side(3)) / max(1, side(0) + side(2))
                        if abs(a / plain - 1) < 0.15 { shape = PageScanner.snapToPaper(a) }
                    }
                }
            }
        }
        var flat = false
        if let page = corners, page.count == 4,
           let filter = CIFilter(name: "CIPerspectiveCorrection") {
            func at(_ p: CGPoint) -> CIVector {
                CIVector(x: box.minX + p.x * box.width, y: box.minY + p.y * box.height)
            }
            filter.setValue(image, forKey: kCIInputImageKey)
            filter.setValue(at(page[0]), forKey: "inputTopLeft")
            filter.setValue(at(page[1]), forKey: "inputTopRight")
            filter.setValue(at(page[3]), forKey: "inputBottomLeft")
            filter.setValue(at(page[2]), forKey: "inputBottomRight")
            if var out = filter.outputImage {
                // (given the page's true shape: the straightening leaves it the outline's shape)
                if let a = shape, out.extent.width > 1, out.extent.height > 1 {
                    let now = out.extent.height / out.extent.width
                    let sy = sqrt(a / now), sx = 1 / sy
                    if abs(sy - 1) > 0.002 {
                        out = out.transformed(by: CGAffineTransform(scaleX: sx, y: sy))
                        out = out.transformed(by: CGAffineTransform(translationX: -out.extent.minX, y: -out.extent.minY))
                    }
                }
                image = out; flat = true
            }
        }
        // (a page found and straightened: cleaned by Apple's own document filter — the one its scanner is
        // built on: shadows away, the paper whitened, the ink kept with its soft edges — instead of Stand's
        // own cleaning; the review then only chooses its look: greys, black and white or colour)
        var enhanced = false
        if flat, (UserDefaults.standard.object(forKey: "standAppleClean") as? Bool ?? true) {
            let e = CIFilter.documentEnhancer()
            e.inputImage = image
            e.amount = Float(UserDefaults.standard.object(forKey: "standAppleCleanAmount") as? Double ?? 1.0)
            if let out = e.outputImage { image = out.cropped(to: image.extent); enhanced = true }
        }
        let longest = max(image.extent.width, image.extent.height)
        let k = min(1, 3200 / longest)
        if k < 1 { image = image.transformed(by: CGAffineTransform(scaleX: k, y: k)) }
        guard let jpeg = ciContext.jpegRepresentation(
            of: image,
            colorSpace: CGColorSpaceCreateDeviceRGB(),
            options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.92]
        ) else { return nil }
        // (a page already flattened says so in its name: it is not looked for again in the review)
        let url = incomingDir.appendingPathComponent(UUID().uuidString + (enhanced ? "-enh-flat.jpg" : flat ? "-flat.jpg" : "-scan.jpg"))
        do { try jpeg.write(to: url); return url } catch { return nil }
    }

    // The page just scanned, straightened, pops up small in the middle for a moment (to see that it
    // came out well), then flies down to the page count and is gone.
    private var shotFrom: CGRect?
    /// the page's corners as outlined on the screen when the photo was taken (upright, normalized,
    /// origin at the bottom left, TL TR BR BL): used when the photo itself does not show the page clearly
    private var shotQuad: [CGPoint]?
    private func showPage(_ url: URL) {
        guard let img = UIImage(contentsOfFile: url.path), img.size.width > 0 else { return }
        let b = view.bounds
        let s = min(b.width * 0.46 / img.size.width, b.height * 0.42 / img.size.height)
        let size = CGSize(width: img.size.width * s, height: img.size.height * s)
        let mid = CGRect(x: (b.width - size.width) / 2, y: (b.height - size.height) / 2 - 20, width: size.width, height: size.height)
        let card = UIView(frame: shotFrom.flatMap { $0.width > 20 ? $0 : nil } ?? mid.insetBy(dx: size.width * 0.3, dy: size.height * 0.3))
        card.layer.shadowColor = UIColor.black.cgColor; card.layer.shadowOpacity = 0.45; card.layer.shadowRadius = 18; card.layer.shadowOffset = CGSize(width: 0, height: 8)
        card.isUserInteractionEnabled = false
        let iv = UIImageView(image: img)
        iv.frame = card.bounds; iv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        iv.contentMode = .scaleAspectFill; iv.clipsToBounds = true
        iv.layer.cornerRadius = 8; iv.layer.borderWidth = 3; iv.layer.borderColor = UIColor.white.cgColor
        card.addSubview(iv)
        view.insertSubview(card, belowSubview: flash)
        card.alpha = 0.2
        UIView.animate(withDuration: 0.42, delay: 0, usingSpringWithDamping: 0.72, initialSpringVelocity: 0.6, options: [.curveEaseOut]) {
            card.frame = mid; card.alpha = 1
            card.transform = CGAffineTransform(rotationAngle: -0.035)
        } completion: { _ in
            UIView.animate(withDuration: 0.5, delay: 1.0, options: [.curveEaseIn]) {
                let end = self.counter.isHidden ? CGPoint(x: b.midX, y: b.maxY - 140) : self.counter.center
                card.center = end
                card.transform = CGAffineTransform(scaleX: 0.12, y: 0.12).rotated(by: -0.2)
                card.alpha = 0
            } completion: { _ in card.removeFromSuperview() }
        }
        // (a gentle tick when the page is kept)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }

    private func flashNow() {
        flash.layer.removeAllAnimations()
        flash.alpha = 0.6
        UIView.animate(withDuration: 0.35) { self.flash.alpha = 0 }
    }

    // MARK: leaving

    @objc private func closeTapped() {
        if pages.isEmpty {
            finish(keep: false)
            return
        }
        let alert = UIAlertController(title: "Leave the scanner?",
                                      message: "The \(pages.count) scanned page\(pages.count == 1 ? "" : "s") will be thrown away.",
                                      preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Keep scanning", style: .cancel))
        alert.addAction(UIAlertAction(title: "Discard", style: .destructive) { _ in self.finish(keep: false) })
        present(alert, animated: true)
    }

    @objc private func doneTapped() {
        doneButton.isEnabled = false
        // wait for a capture that is still being straightened
        work.notify(queue: .main) { self.finish(keep: true) }
    }

    private func finish(keep: Bool) {
        sessionQueue.async { if self.session.isRunning { self.session.stopRunning() } }
        let result = keep ? pages : []
        if !keep { pages.forEach { try? FileManager.default.removeItem(at: $0) } }
        dismiss(animated: true) {
            if keep && !result.isEmpty { self.onFinish?(result) }
        }
    }

    private func fail(_ message: String) {
        let alert = UIAlertController(title: "Scanner", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in self.finish(keep: false) })
        present(alert, animated: true)
    }

    // MARK: geometry

    /// Upright normalized point (origin bottom-left) to a point on screen, matching the aspect-fit preview.
    private func toView(_ n: CGPoint) -> CGPoint {
        let b = view.bounds.size
        let s = min(b.width / imageSize.width, b.height / imageSize.height)
        let dw = imageSize.width * s, dh = imageSize.height * s
        // (a page running out of the picture has corners guessed past its edge: drawn on the edge of the
        // picture, so the outline never goes off the screen)
        let x = min(1, max(0, n.x)), y = min(1, max(0, n.y))
        return CGPoint(x: (b.width - dw) / 2 + x * dw, y: (b.height - dh) / 2 + (1 - y) * dh)
    }

    /// the same page seen again (it may have moved a little): every corner near where it was, for the
    /// page's size
    private func samePage(_ a: [CGPoint], _ b: [CGPoint]) -> Bool {
        let size = max(hypot(a[0].x - a[2].x, a[0].y - a[2].y), 0.05)
        return zip(a, b).allSatisfy { hypot($0.x - $1.x, $0.y - $1.y) < size * 0.12 }
    }

    private func distance(_ a: [CGPoint], _ b: [CGPoint]) -> CGFloat {
        zip(a, b).map { p in hypot(p.0.x - p.1.x, p.0.y - p.1.y) }.max() ?? 1
    }
}
