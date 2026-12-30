package app.stand.android

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Executors

// Listen → YouTube on Android, as on the iPad (ios/Stand/StandYouTubeFind.swift): the performances
// found for a piece (and a performer) are shown in Stand to choose from, and play over the score in
// Stand's own little player, instead of leaving for the YouTube app. YouTube's own search page is
// read (what a browser would show). Nothing is sent but the words searched for.
// Also: a video's chapters (its movements, for its moments), which free scores are really there
// (Find a score), and another app opened at a place (Spotify, YouTube Music; then the web).
object StandMediaNet {
    private val pool = Executors.newFixedThreadPool(4)
    private const val UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"

    private fun page(url: String): String? = try {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 12000; c.readTimeout = 12000
        c.setRequestProperty("User-Agent", UA)
        c.setRequestProperty("Accept-Language", "en")
        // (in Europe YouTube first asks about cookies; this says it was answered, with none kept)
        c.setRequestProperty("Cookie", "SOCS=CAI; CONSENT=PENDING+987")
        c.instanceFollowRedirects = true
        try { if (c.responseCode == 200) c.inputStream.bufferedReader().use { it.readText() } else null } finally { c.disconnect() }
    } catch (_: Exception) { null }

    // ytInitialData: the page's own description of what it shows
    private fun initialData(html: String): Any? {
        val marks = listOf("var ytInitialData = ", "window[\"ytInitialData\"] = ", "ytInitialData = ")
        val m = marks.map { it to html.indexOf(it) }.firstOrNull { it.second >= 0 } ?: return null
        val start = m.second + m.first.length
        val end = html.indexOf(";</script>", start); if (end < 0) return null
        return try { org.json.JSONTokener(html.substring(start, end)).nextValue() } catch (_: Exception) { null }
    }

    fun search(q: String, done: (JSONArray?) -> Unit) = pool.execute {
        val url = "https://www.youtube.com/results?search_query=" + URLEncoder.encode(q, "UTF-8") + "&hl=en"
        // (YouTube now and then answers with a page laid out otherwise, or with nothing in it: asked
        // once more before saying nothing was found)
        var items = page(url)?.let { parse(it) }
        if (items == null || items.length() == 0) items = page(url)?.let { parse(it) } ?: items
        done(items)
    }

    fun parse(html: String): JSONArray? {
        val root = initialData(html) ?: return null
        val out = JSONArray(); val seen = HashSet<String>()
        walk(root) { v, lockup ->
            if (out.length() >= 12) return@walk
            if (lockup) {
                val id = v.optString("contentId")
                if (id.length != 11 || id in seen || !v.optString("contentType", "VIDEO").contains("VIDEO")) return@walk
                val md = v.optJSONObject("metadata")?.optJSONObject("lockupMetadataViewModel")
                val title = md?.optJSONObject("title")?.optString("content").orEmpty()
                val parts = ArrayList<String>()
                collect(md?.opt("metadata")) { d -> d.optJSONObject("text")?.optString("content")?.takeIf { it.isNotEmpty() }?.let { parts.add(it) } }
                var len = ""
                collect(v.opt("contentImage")) { d ->
                    val t = d.optJSONObject("thumbnailBadgeViewModel")?.optString("text").orEmpty()
                    if (len.isEmpty() && Regex("^\\d+(:\\d\\d)+$").matches(t)) len = t
                }
                // (live streams and Shorts have no length shown: left out)
                if (title.isEmpty() || len.isEmpty()) return@walk
                seen.add(id)
                out.put(JSONObject().put("id", id).put("title", title).put("by", parts.firstOrNull() ?: "").put("len", len)
                    .put("views", parts.firstOrNull { it.lowercase().contains("view") } ?: "")
                    .put("pic", "https://i.ytimg.com/vi/$id/mqdefault.jpg"))
            } else {
                val id = v.optString("videoId")
                if (id.length != 11 || id in seen) return@walk
                val len = v.optJSONObject("lengthText")?.optString("simpleText").orEmpty(); if (len.isEmpty()) return@walk
                seen.add(id)
                val owner = text(v.opt("ownerText"))
                out.put(JSONObject().put("id", id).put("title", text(v.opt("title"))).put("by", owner.ifEmpty { text(v.opt("longBylineText")) })
                    .put("len", len).put("views", text(v.opt("shortViewCountText"))).put("pic", "https://i.ytimg.com/vi/$id/mqdefault.jpg"))
            }
        }
        return out
    }

    // Listen → Apple Music (and Spotify's list): the recordings found, from Apple's own public search
    // (the one the iTunes Store has always offered), in the tablet's own country (StandAppleMusicFind.swift)
    fun searchMusic(q: String, done: (JSONArray?) -> Unit) = pool.execute {
        val cc = (java.util.Locale.getDefault().country.ifEmpty { "US" }).lowercase()
        val url = "https://itunes.apple.com/search?term=" + URLEncoder.encode(q, "UTF-8") + "&media=music&entity=song&limit=25&country=" + cc
        val body = page(url)
        val out = try {
            val res = JSONObject(body ?: "").optJSONArray("results") ?: JSONArray()
            val o = JSONArray(); val seen = HashSet<String>()
            for (i in 0 until res.length()) {
                val r = res.optJSONObject(i) ?: continue
                val link = r.optString("trackViewUrl"); val name = r.optString("trackName"); val id = r.optLong("trackId", 0).toString()
                if (link.isEmpty() || name.isEmpty() || id == "0" || !seen.add(id)) continue
                val sec = r.optLong("trackTimeMillis", 0) / 1000
                o.put(JSONObject().put("id", id).put("title", name).put("by", r.optString("artistName")).put("album", r.optString("collectionName"))
                    .put("len", if (sec > 0) "%d:%02d".format(sec / 60, sec % 60) else "").put("pic", r.optString("artworkUrl100").replace("100x100", "200x200")).put("url", link))
            }
            o
        } catch (_: Exception) { null }
        done(out)
    }

    // A video's chapters (the movements of a piece, often): each one's name and where it starts
    fun chapters(id: String, done: (JSONArray) -> Unit) = pool.execute {
        val out = ArrayList<JSONObject>()
        if (Regex("^[A-Za-z0-9_-]{11}$").matches(id)) {
            val root = page("https://www.youtube.com/watch?v=$id&hl=en")?.let { initialData(it) }
            val seen = HashSet<Long>()
            if (root != null) collect(root) { d ->
                val c = d.optJSONObject("chapterRenderer") ?: return@collect
                val ms = c.optLong("timeRangeStartMillis", -1); val name = text(c.opt("title"))
                if (ms >= 0 && name.isNotEmpty() && seen.add(ms)) out.add(JSONObject().put("t", ms / 1000.0).put("name", name))
            }
        }
        done(JSONArray(out.sortedBy { it.optDouble("t") }))
    }

    // Find a score: which of these free scores are really there, as PDFs (asked for their heading only)
    fun check(urls: List<String>, done: (JSONObject) -> Unit) = pool.execute {
        val ok = JSONObject()
        val jobs = urls.take(24).filter { it.startsWith("https://") }.map { s ->
            pool.submit {
                val good = try {
                    val c = URL(s).openConnection() as HttpURLConnection
                    c.requestMethod = "HEAD"; c.connectTimeout = 8000; c.readTimeout = 8000
                    try {
                        val mime = (c.contentType ?: "").lowercase()
                        c.responseCode == 200 && (mime.contains("pdf") || s.lowercase().substringBefore('?').endsWith(".pdf") && !mime.contains("html"))
                    } finally { c.disconnect() }
                } catch (_: Exception) { false }
                synchronized(ok) { ok.put(s, good) }
            }
        }
        for (j in jobs) try { j.get() } catch (_: Exception) {}
        done(ok)
    }

    // Another app at that place (Spotify, YouTube Music): the first that opens; then the web
    fun openApp(ctx: Context, urls: List<String>) {
        for (u in urls) {
            try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return }
            catch (_: ActivityNotFoundException) {} catch (_: Exception) {}
        }
    }

    // the videos, in the order the page shows them (the results themselves before anything beside them)
    private fun walk(x: Any?, f: (JSONObject, Boolean) -> Unit) {
        when (x) {
            is JSONObject -> {
                x.optJSONObject("videoRenderer")?.let { f(it, false); return }
                x.optJSONObject("lockupViewModel")?.let { f(it, true); return }
                val keys = x.keys().asSequence().toList().sortedBy { if (it == "contents" || it == "primaryContents") 0 else 1 }
                for (k in keys) walk(x.opt(k), f)
            }
            is JSONArray -> for (i in 0 until x.length()) walk(x.opt(i), f)
        }
    }
    // every object inside, in order
    private fun collect(x: Any?, f: (JSONObject) -> Unit) {
        when (x) {
            is JSONObject -> { f(x); for (k in x.keys().asSequence().toList().sorted()) collect(x.opt(k), f) }
            is JSONArray -> for (i in 0 until x.length()) collect(x.opt(i), f)
        }
    }
    private fun text(x: Any?): String {
        val d = x as? JSONObject ?: return ""
        d.optString("simpleText").takeIf { it.isNotEmpty() }?.let { return it }
        val runs = d.optJSONArray("runs") ?: return ""
        return (0 until runs.length()).joinToString("") { runs.optJSONObject(it)?.optString("text").orEmpty() }
    }
}
