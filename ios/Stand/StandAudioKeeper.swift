// StandAudioKeeper.swift
// Keeps sound and the microphone working after Stand has been in the background, after a call or
// Siri, and after iOS restarts its audio services. Each time, the audio session is switched on again
// and the page is told (window.standAudioWake), so it can wake or rebuild its sound system and
// reopen the microphone. Without this, sound could stay silent until Stand was closed and reopened.

import Foundation
import UIKit
import WebKit
import AVFoundation

final class StandAudioKeeper: NSObject {
    static let shared = StandAudioKeeper()
    private weak var webView: WKWebView?
    private var installed = false

    func install(on webView: WKWebView) {
        self.webView = webView
        guard !installed else { return }
        installed = true
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(becameActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(interrupted(_:)), name: AVAudioSession.interruptionNotification, object: nil)
        nc.addObserver(self, selector: #selector(servicesReset), name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
    }

    private func activate() {
        let session = AVAudioSession.sharedInstance()
        // The kind of sound is only set when it is not one Stand uses already: the page chooses
        // playback, or play-and-record while the microphone listens, and changing it under a
        // metronome that is playing made a short gap in the sound when coming back to Stand.
        if session.category != .playAndRecord && session.category != .playback {
            try? session.setCategory(.playAndRecord, mode: .default,
                                     options: [.defaultToSpeaker, .allowBluetoothA2DP, .allowAirPlay, .mixWithOthers])
        }
        try? session.setActive(true)
        standApplyRoute()
    }

    // Stand is in the background and nothing plays or listens (the page has let its sound rest): the
    // sound is let go, so iOS no longer shows Stand as playing (the grey speaker in the Dynamic Island).
    // It is only let go when, a moment later, Stand is still away and the page says it is still resting
    // (nothing started meanwhile) and no video is being recorded; anything that plays again switches it
    // on first (wake), and so does coming back to Stand.
    private var letGo = false
    func rest(recording: @escaping () -> Bool) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
            guard let self = self, UIApplication.shared.applicationState != .active, let wv = self.webView, !recording() else { return }
            wv.evaluateJavaScript("!!(window.standStillResting && window.standStillResting())") { r, _ in
                guard (r as? Bool) == true, UIApplication.shared.applicationState != .active, !recording() else { return }
                if (try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)) != nil { self.letGo = true }
            }
        }
    }
    // The page asks for its sound again (a video in the little player took the iPad's sound for a
    // moment: played, paused or moved): the session is switched on again, as Stand's.
    func keep() {
        DispatchQueue.main.async { [weak self] in self?.letGo = false; self?.activate() }
    }
    func wake() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.letGo else { return }
            self.letGo = false
            self.activate()
        }
    }

    private func tellPage(_ reason: String) {
        let src = "window.standAudioWake && window.standAudioWake('\(reason)')"
        DispatchQueue.main.async { [weak self] in self?.webView?.evaluateJavaScript(src, completionHandler: nil) }
    }

    @objc private func becameActive() {
        letGo = false
        activate()
        // a moment later too: WebKit wakes its own audio after the app is active
        tellPage("active")
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [weak self] in self?.tellPage("active") }
    }

    @objc private func interrupted(_ note: Notification) {
        guard let info = note.userInfo, let raw = info[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        if type == .ended {
            activate()
            tellPage("interruption")
        }
    }

    @objc private func servicesReset() {
        // iOS restarted its audio: everything built on the old sound system is gone
        DispatchQueue.main.async { [weak self] in
            self?.activate()
            self?.tellPage("reset")
        }
    }
}
