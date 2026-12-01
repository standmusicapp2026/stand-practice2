// StandFolderImport.swift
// "Bring your scores from another app": a folder chosen in Files (another score app's folder, or any
// folder of PDFs) is listed here, and the page reads its files one at a time straight from where
// they are (stand://…/__picked/…), so a library of thousands of PDFs is never copied twice or held in
// memory at once. Its sub-folders come along as names, for the page to make folders of them.

import Foundation
import UIKit
import UniformTypeIdentifiers

/// The folder the person chose, kept open (security scope) while the page reads from it.
var standPickedFolder: URL?
/// Several folders chosen at once: each by its name (the first part of what the page asks for).
var standPickedRoots: [String: URL] = [:]

final class StandFolderImport: NSObject, UIDocumentPickerDelegate {
    static let shared = StandFolderImport()
    private var onList: (([String: Any]) -> Void)?
    // (and what a Stand backup holds, when the folder is another Stand's: its library, recordings,
    // videos and the pieces of its markings — the page brings those back whole, never one by one)
    private static let kinds: Set<String> = ["pdf", "jpg", "jpeg", "png", "heic", "heif", "tif", "tiff", "zip", "4sb", "4sc", "4ss", "standbackup",
                                             "json", "mov", "mp4", "m4v", "webm", "wav", "m4a", "bin", "f32", "i16", "u8"]

    private var filesMode = false

    // Files, not a folder: any kind (a PDF, pictures, forScore's .4sc or .4sb, a .zip); copies of
    // them are put together in a folder of Stand's own, read like a folder chosen in Files.
    func pickFiles(from vc: UIViewController, onList: @escaping ([String: Any]) -> Void) {
        self.onList = onList
        filesMode = true
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.item], asCopy: true)
        picker.delegate = self
        picker.allowsMultipleSelection = true
        vc.present(picker, animated: true)
    }

    // Folders and files in one go (the first "Bring your library"): whatever is chosen — another
    // app's folder, several folders, PDFs, an archive — comes in, folders as folders.
    func pickAny(from vc: UIViewController, start: String = "", onList: @escaping ([String: Any]) -> Void) {
        self.onList = onList
        filesMode = false
        anyMode = true
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder, .item], asCopy: false)
        picker.delegate = self
        picker.allowsMultipleSelection = true
        if let u = Self.startURL(start) { picker.directoryURL = u }
        vc.present(picker, animated: true)
    }
    // Where Files opens: "On My iPad" (Stand's own folder there — one step back, the folders of the
    // other apps: forScore, piaScore…), or, to bring a backup back, iCloud Drive › Stand, where
    // backups are saved. Files opens where it was last if the place is not there.
    static func startURL(_ start: String) -> URL? {
        let fm = FileManager.default
        guard let docs = fm.urls(for: .documentDirectory, in: .userDomainMask).first else { return nil }
        switch start {
        case "ipad": return docs
        case "backup":
            // (iCloud Drive › Stand: the folder the backups are saved to — on a new iPad, or Stand put
            // back, nothing is left in Stand's own folder)
            let home = URL(fileURLWithPath: NSHomeDirectory())
            var root = home
            while root.pathComponents.count > 1, root.lastPathComponent != "mobile" { root.deleteLastPathComponent() }
            let cloud = root.appendingPathComponent("Library/Mobile Documents/com~apple~CloudDocs", isDirectory: true)
            return cloud.appendingPathComponent("Stand", isDirectory: true)
        default: return nil
        }
    }
    private var anyMode = false
    private var looseDir: URL?

    func pick(from vc: UIViewController, onList: @escaping ([String: Any]) -> Void) {
        self.onList = onList
        filesMode = false
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder], asCopy: false)
        picker.delegate = self
        if let u = Self.startURL("ipad") { picker.directoryURL = u }
        // (one folder or several: inside a folder, "Open" takes that folder; in a list, "Select"
        // then the folders, then "Open")
        picker.allowsMultipleSelection = true
        vc.present(picker, animated: true)
    }

    // (the simulator self-test only: a folder inside Stand's Documents, as if chosen in Files)
    func pickForTest(_ rel: String, onList: @escaping ([String: Any]) -> Void) {
        guard ProcessInfo.processInfo.arguments.contains("-standSelfTest"),
              let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { onList(["cancelled": true]); return }
        // (several folders: "a|b", as if chosen together)
        if rel.contains("|") {
            self.onList = onList
            let urls = rel.split(separator: "|").map { docs.appendingPathComponent(String($0), isDirectory: true) }
            documentPicker(UIDocumentPickerViewController(forOpeningContentTypes: [.folder]), didPickDocumentsAt: urls)
            return
        }
        let url = docs.appendingPathComponent(rel, isDirectory: true)
        for (_, u) in standPickedRoots { u.stopAccessingSecurityScopedResource() }
        standPickedRoots = [:]
        standPickedFolder = url
        DispatchQueue.global(qos: .userInitiated).async { let list = Self.list(url); DispatchQueue.main.async { onList(list) } }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let url = urls.first else { onList?(["cancelled": true]); return }
        if anyMode {
            anyMode = false
            let isDir = { (u: URL) -> Bool in (try? u.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory == true }
            let dirs = urls.filter(isDir), loose = urls.filter { !isDir($0) }
            if !loose.isEmpty {
                // (files: copied into a folder of Stand's own, read like the files picked alone)
                let fm = FileManager.default
                let top = fm.temporaryDirectory.appendingPathComponent("StandPicked", isDirectory: true)
                try? fm.removeItem(at: top)
                let dir = top.appendingPathComponent(UUID().uuidString, isDirectory: true)
                try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
                for u in loose {
                    let ok = u.startAccessingSecurityScopedResource()
                    var dest = dir.appendingPathComponent(u.lastPathComponent), n = 2
                    while fm.fileExists(atPath: dest.path) { dest = dir.appendingPathComponent("\(u.deletingPathExtension().lastPathComponent) \(n).\(u.pathExtension)"); n += 1 }
                    try? fm.copyItem(at: u, to: dest)
                    if ok { u.stopAccessingSecurityScopedResource() }
                }
                if dirs.isEmpty {
                    if let old = standPickedFolder { old.stopAccessingSecurityScopedResource() }
                    for (_, u) in standPickedRoots { u.stopAccessingSecurityScopedResource() }
                    standPickedRoots = [:]
                    standPickedFolder = dir
                    let reply = onList
                    DispatchQueue.global(qos: .userInitiated).async { var list = Self.list(dir); list["name"] = ""; DispatchQueue.main.async { reply?(list) } }
                    return
                }
                looseDir = dir
            }
            if let ld = looseDir, !dirs.isEmpty {
                // (folders and files together: the files come in with no folder, the folders as folders)
                looseDir = nil
                if let old = standPickedFolder { old.stopAccessingSecurityScopedResource() }
                for (_, u) in standPickedRoots { u.stopAccessingSecurityScopedResource() }
                standPickedFolder = nil
                var roots: [String: URL] = ["": ld]
                for u in dirs {
                    _ = u.startAccessingSecurityScopedResource()
                    var name = u.lastPathComponent, n = 2
                    while roots[name] != nil { name = "\(u.lastPathComponent) \(n)"; n += 1 }
                    roots[name] = u
                }
                standPickedRoots = roots
                let reply = onList
                DispatchQueue.global(qos: .userInitiated).async {
                    var files: [[String: Any]] = []; var notHere = 0
                    for (name, u) in roots.sorted(by: { $0.key.localizedStandardCompare($1.key) == .orderedAscending }) {
                        let l = Self.list(u)
                        notHere += l["notHere"] as? Int ?? 0
                        for f in l["files"] as? [[String: Any]] ?? [] { var g = f; let r = f["rel"] as? String ?? ""; g["rel"] = name.isEmpty ? r : name + "/" + r; files.append(g) }
                    }
                    DispatchQueue.main.async { reply?(["name": "", "files": files, "notHere": notHere]) }
                }
                return
            }
            documentPicker(controller, didPickDocumentsAt: dirs)
            return
        }
        if filesMode {
            filesMode = false
            if let old = standPickedFolder { old.stopAccessingSecurityScopedResource() }
            for (_, u) in standPickedRoots { u.stopAccessingSecurityScopedResource() }
            standPickedRoots = [:]
            // (the copies iOS made, gathered in one folder; the last time's let go)
            let fm = FileManager.default
            let top = fm.temporaryDirectory.appendingPathComponent("StandPicked", isDirectory: true)
            try? fm.removeItem(at: top)
            let dir = top.appendingPathComponent(UUID().uuidString, isDirectory: true)
            try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
            for u in urls {
                var dest = dir.appendingPathComponent(u.lastPathComponent), n = 2
                while fm.fileExists(atPath: dest.path) { dest = dir.appendingPathComponent("\(u.deletingPathExtension().lastPathComponent) \(n).\(u.pathExtension)"); n += 1 }
                if (try? fm.moveItem(at: u, to: dest)) == nil { try? fm.copyItem(at: u, to: dest) }
            }
            standPickedFolder = dir
            let reply = onList
            DispatchQueue.global(qos: .userInitiated).async { var list = Self.list(dir); list["name"] = ""; DispatchQueue.main.async { reply?(list) } }
            return
        }
        if let old = standPickedFolder { old.stopAccessingSecurityScopedResource() }
        for (_, u) in standPickedRoots { u.stopAccessingSecurityScopedResource() }
        standPickedRoots = [:]; standPickedFolder = nil
        let reply = onList
        if urls.count == 1 {
            _ = url.startAccessingSecurityScopedResource()
            standPickedFolder = url
            DispatchQueue.global(qos: .userInitiated).async {
                let list = Self.list(url)
                DispatchQueue.main.async { reply?(list) }
            }
            return
        }
        // several folders: each comes in as a folder of its own name
        var roots: [String: URL] = [:]
        for u in urls {
            _ = u.startAccessingSecurityScopedResource()
            var name = u.lastPathComponent, n = 2
            while roots[name] != nil { name = "\(u.lastPathComponent) \(n)"; n += 1 }
            roots[name] = u
        }
        standPickedRoots = roots
        DispatchQueue.global(qos: .userInitiated).async {
            var files: [[String: Any]] = []; var notHere = 0
            for (name, u) in roots.sorted(by: { $0.key.localizedStandardCompare($1.key) == .orderedAscending }) {
                let l = Self.list(u)
                notHere += l["notHere"] as? Int ?? 0
                for f in l["files"] as? [[String: Any]] ?? [] { var g = f; g["rel"] = name + "/" + (f["rel"] as? String ?? ""); files.append(g) }
            }
            DispatchQueue.main.async { reply?(["name": "", "files": files, "notHere": notHere]) }
        }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        filesMode = false; anyMode = false
        onList?(["cancelled": true])
    }

    private static func list(_ root: URL) -> [String: Any] {
        var files: [[String: Any]] = []
        var notHere = 0
        let keys: [URLResourceKey] = [.isRegularFileKey, .fileSizeKey, .ubiquitousItemDownloadingStatusKey, .contentModificationDateKey]
        let base = root.resolvingSymlinksInPath().standardizedFileURL.path
        let en = FileManager.default.enumerator(at: root, includingPropertiesForKeys: keys, options: [.skipsPackageDescendants])
        while let f = en?.nextObject() as? URL {
            let name = f.lastPathComponent
            // (a file kept only in iCloud shows here as ".Name.pdf.icloud": it is asked for, and counted)
            if name.hasPrefix(".") {
                if name.hasSuffix(".icloud") { notHere += 1; try? FileManager.default.startDownloadingUbiquitousItem(at: f) }
                continue
            }
            guard kinds.contains(f.pathExtension.lowercased()) else { continue }
            let v = try? f.resourceValues(forKeys: Set(keys))
            guard v?.isRegularFile == true else { continue }
            var rel = f.resolvingSymlinksInPath().standardizedFileURL.path
            if rel.hasPrefix(base) { rel = String(rel.dropFirst(base.count)) }
            while rel.hasPrefix("/") { rel.removeFirst() }
            // (when it was last changed: of several copies of one score, the newest is kept)
            files.append(["rel": rel, "size": v?.fileSize ?? 0, "mt": Int((v?.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000)])
            if files.count >= 20000 { break }
        }
        files.sort { ($0["rel"] as? String ?? "").localizedStandardCompare($1["rel"] as? String ?? "") == .orderedAscending }
        return ["name": root.lastPathComponent, "files": files, "notHere": notHere]
    }
}
