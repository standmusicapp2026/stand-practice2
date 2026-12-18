package app.stand.android

import android.content.ContentResolver
import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.provider.MediaStore
import android.util.Base64
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream

// The Stand folder of the tablet: Files › Documents › Stand (Backup, Scores, Recordings,
// Diagnostics), as on the iPad's "On My iPad › Stand". Written through Android's MediaStore, so
// no permission is asked for, and the folder stays when Stand is deleted.
// The page asks the same way as on the iPad (window.webkit.messageHandlers.standSave):
// begin / chunk / end / cancel, remove, keep, purge.
class StandFiles(private val ctx: Context, private val send: (String, JSONObject) -> Unit) {

    private val cr: ContentResolver get() = ctx.contentResolver
    private val files: Uri = MediaStore.Files.getContentUri("external")
    private val root = "Documents/Stand/"
    private val open = HashMap<String, Triple<FileOutputStream, File, Pair<String, String>>>()
    private val tmpDir: File get() = File(ctx.cacheDir, "save").apply { mkdirs() }

    private fun clean(s: String) = s.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001f]"), " ").trim().ifEmpty { "file" }
    private fun dirOf(folder: String): String =
        root + folder.split('/').map { clean(it) }.filter { it.isNotEmpty() && it != "." && it != ".." }.joinToString("") { "$it/" }

    // A file of the Stand folder (one Stand wrote: the only ones it can see without asking)
    fun find(dir: String, name: String): Uri? {
        cr.query(files, arrayOf(MediaStore.MediaColumns._ID),
            "${MediaStore.MediaColumns.RELATIVE_PATH}=? AND ${MediaStore.MediaColumns.DISPLAY_NAME}=?",
            arrayOf(dir, name), null)?.use { c -> if (c.moveToFirst()) return Uri.withAppendedPath(files, c.getLong(0).toString()) }
        return null
    }

    // Read back for the page (/__docs/…: the backup in Stand › Backup)
    fun openDoc(rel: String): InputStream? {
        val parts = rel.split('/').filter { it.isNotEmpty() }
        if (parts.isEmpty()) return null
        val dir = dirOf((listOf("Backup") + parts.dropLast(1)).joinToString("/"))
        val u = find(dir, clean(parts.last())) ?: return null
        return try { cr.openInputStream(u) } catch (_: Exception) { null }
    }

    fun save(b: JSONObject) {
        val id = b.optString("id")
        when (b.optString("op")) {
            "begin" -> {
                val tmp = File(tmpDir, "save-" + System.nanoTime())
                open[id] = Triple(FileOutputStream(tmp), tmp, dirOf(b.optString("folder")) to clean(b.optString("name", "file")))
                if (b.optBoolean("share")) shareIds.add(id)
            }
            "chunk" -> {
                val e = open[id] ?: return fail(id, "chunk")
                try { e.first.write(Base64.decode(b.optString("data"), Base64.DEFAULT)) }
                catch (x: Exception) { drop(id); send("standSaved", JSONObject().put("id", id).put("ok", false).put("error", "There is not enough space on this device (" + (x.message ?: "") + ")")); return }
                send("standSavedChunk", JSONObject().put("id", id))
            }
            "end" -> {
                val e = open.remove(id) ?: return fail(id, "none")
                try { e.first.close() } catch (_: Exception) {}
                val (dir, name) = e.third
                if (shareIds.remove(id)) {
                    // (to be shared: Android's sheet, from a copy of its own)
                    val out = File(File(ctx.cacheDir, "share").apply { mkdirs() }, name)
                    e.second.renameTo(out)
                    send("standSaved", JSONObject().put("id", id).put("ok", true).put("path", ""))
                    onShare?.invoke(listOf(out))
                    return
                }
                try {
                    val u = find(dir, name) ?: cr.insert(files, ContentValues().apply {
                        put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                        put(MediaStore.MediaColumns.RELATIVE_PATH, dir)
                        put(MediaStore.MediaColumns.MIME_TYPE, mimeOf(name))
                        put(MediaStore.MediaColumns.IS_PENDING, 1)
                    }) ?: throw Exception("not created")
                    cr.openOutputStream(u, "wt")!!.use { o -> e.second.inputStream().use { it.copyTo(o, 1 shl 16) } }
                    cr.update(u, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
                    e.second.delete()
                    send("standSaved", JSONObject().put("id", id).put("ok", true).put("path", (dir.removePrefix(root)) + name))
                } catch (x: Exception) {
                    e.second.delete()
                    send("standSaved", JSONObject().put("id", id).put("ok", false).put("error", x.message ?: "not saved"))
                }
            }
            "cancel" -> { shareIds.remove(id); drop(id) }
            "remove" -> {
                // one file Stand wrote earlier (a score copy renamed or moved)
                val parts = b.optString("path").split('/').filter { it.isNotEmpty() }
                if (parts.size < 2 || parts[0] !in listOf("Scores", "Books", "Backups", "Recordings", "Backup")) return
                find(dirOf(parts.dropLast(1).joinToString("/")), clean(parts.last()))?.let { try { cr.delete(it, null, null) } catch (_: Exception) {} }
            }
            "purge" -> for (f in listOf("Backups", "Recordings")) {
                listIn(dirOf(f)).filter { it.second.endsWith(".zip", true) && it.second.startsWith("Stand") }.forEach { try { cr.delete(it.first, null, null) } catch (_: Exception) {} }
            }
            "keep" -> {
                // the older files of a kind go, the newest few stay
                val prefix = b.optString("prefix"); if (prefix.isEmpty()) return
                val count = maxOf(1, b.optInt("count", 3))
                listIn(dirOf(b.optString("folder"))).filter { it.second.startsWith(prefix) }.drop(count)
                    .forEach { try { cr.delete(it.first, null, null) } catch (_: Exception) {} }
            }
        }
    }

    // The files of one folder of Stand's, newest first
    fun listIn(dir: String): List<Pair<Uri, String>> {
        val out = mutableListOf<Pair<Uri, String>>()
        cr.query(files, arrayOf(MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME),
            "${MediaStore.MediaColumns.RELATIVE_PATH}=?", arrayOf(dir), "${MediaStore.MediaColumns.DATE_MODIFIED} DESC")?.use { c ->
            while (c.moveToNext()) out.add(Uri.withAppendedPath(files, c.getLong(0).toString()) to c.getString(1))
        }
        return out
    }
    // Everything under a folder of Stand's (its sub-folders too), for Copy to Google Drive
    fun listUnder(folder: String): List<Uri> {
        val dir = dirOf(folder); val out = mutableListOf<Uri>()
        cr.query(files, arrayOf(MediaStore.MediaColumns._ID), "${MediaStore.MediaColumns.RELATIVE_PATH} LIKE ?", arrayOf("$dir%"), null)?.use { c ->
            while (c.moveToNext()) out.add(Uri.withAppendedPath(files, c.getLong(0).toString()))
        }
        return out
    }

    var onShare: ((List<File>) -> Unit)? = null
    private val shareIds = HashSet<String>()
    private fun drop(id: String) { open.remove(id)?.let { try { it.first.close() } catch (_: Exception) {}; it.second.delete() } }
    private fun fail(id: String, why: String) { drop(id); send("standSaved", JSONObject().put("id", id).put("ok", false).put("error", why)) }
    private fun mimeOf(n: String) = when (n.substringAfterLast('.', "").lowercase()) {
        "pdf" -> "application/pdf"; "zip" -> "application/zip"; "json" -> "application/json"; "txt", "log" -> "text/plain"
        "m4a" -> "audio/mp4"; "mp4" -> "video/mp4"; "wav" -> "audio/wav"; "jpg", "jpeg" -> "image/jpeg"; "png" -> "image/png"
        else -> "application/octet-stream"
    }
}
