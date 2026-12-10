import UIKit
import VisionKit

// Scan with Apple's own document camera (the one in Notes and Files), chosen in Settings › Scan: it
// finds the page, takes it, straightens it and gives it with its own look (colour, greys, black and
// white or photo, chosen in its camera). Its pages are written into the incoming folder as already
// flat pages ("-apple-flat.jpg"), so the review keeps them as Apple gave them: not looked for again,
// not cleaned, unless a look is chosen in the review.
final class StandAppleScan: NSObject, VNDocumentCameraViewControllerDelegate {
    static var supported: Bool { VNDocumentCameraViewController.isSupported }
    private var onFinish: (([URL]) -> Void)?
    private var keep: StandAppleScan?

    func start(on host: UIViewController, done: @escaping ([URL]) -> Void) {
        onFinish = done
        keep = self   // (kept alive while the camera is open)
        let cam = VNDocumentCameraViewController()
        cam.delegate = self
        cam.modalPresentationStyle = .fullScreen
        host.present(cam, animated: true)
    }

    func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
        var urls: [URL] = []
        for i in 0..<scan.pageCount {
            let img = scan.imageOfPage(at: i)
            guard let data = img.jpegData(compressionQuality: 0.92) else { continue }
            let url = incomingDir.appendingPathComponent(UUID().uuidString + "-apple-flat.jpg")
            if (try? data.write(to: url)) != nil { urls.append(url) }
        }
        controller.dismiss(animated: true) { [weak self] in self?.finish(urls) }
    }
    func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) {
        controller.dismiss(animated: true) { [weak self] in self?.finish([]) }
    }
    func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error) {
        controller.dismiss(animated: true) { [weak self] in self?.finish([]) }
    }
    private func finish(_ urls: [URL]) {
        let f = onFinish; onFinish = nil; keep = nil
        if !urls.isEmpty { f?(urls) }
    }
}
