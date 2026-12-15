package app.stand.android

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

// "Find a score" (IMSLP, Mutopia): the score's own page opens over Stand, as on the iPad. When the
// page hands over the PDF (after its terms are accepted), the file is brought in and the page closes:
// the score lands on the stand by itself. Back or Close leaves the page without bringing anything.
class ScoreBrowser(
    private val act: Activity,
    private val parent: ViewGroup,
    private val incoming: File,
    private val failText: String,
    private val done: (File?, String) -> Unit,
) {
    private val root = LinearLayout(act).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.WHITE) }
    private val web = WebView(act)
    private val status = TextView(act)
    private val spin = ProgressBar(act)
    private var finished = false

    @SuppressLint("SetJavaScriptEnabled")
    fun open(url: String, title: String) {
        val dp = act.resources.displayMetrics.density
        // the top bar: the score's name and Close
        val bar = LinearLayout(act).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            setPadding((16 * dp).toInt(), (10 * dp).toInt(), (8 * dp).toInt(), (10 * dp).toInt())
            setBackgroundColor(0xFFF3F4F7.toInt())
        }
        val name = TextView(act).apply { text = title; textSize = 17f; setTypeface(typeface, Typeface.BOLD); setTextColor(0xFF121522.toInt()); maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END }
        val close = TextView(act).apply {
            text = act.getString(android.R.string.cancel); textSize = 16f; setTextColor(0xFF1F3A8F.toInt()); setTypeface(typeface, Typeface.BOLD)
            setPadding((14 * dp).toInt(), (8 * dp).toInt(), (14 * dp).toInt(), (8 * dp).toInt())
            setOnClickListener { finish(null, "") }
        }
        spin.isIndeterminate = true; spin.visibility = View.GONE
        bar.addView(name, LinearLayout.LayoutParams(0, -2, 1f))
        bar.addView(spin, LinearLayout.LayoutParams((22 * dp).toInt(), (22 * dp).toInt()))
        bar.addView(close)
        status.apply { textSize = 14f; setTextColor(0xFF61687B.toInt()); setPadding((16 * dp).toInt(), 0, (16 * dp).toInt(), (8 * dp).toInt()); setBackgroundColor(0xFFF3F4F7.toInt()); visibility = View.GONE }
        root.addView(bar, LinearLayout.LayoutParams(-1, -2))
        root.addView(status, LinearLayout.LayoutParams(-1, -2))
        root.addView(web, LinearLayout.LayoutParams(-1, 0, 1f))
        parent.addView(root, FrameLayout.LayoutParams(-1, -1))

        with(web.settings) { javaScriptEnabled = true; domStorageEnabled = true; textZoom = 100; builtInZoomControls = true; displayZoomControls = false; useWideViewPort = true; loadWithOverviewMode = true }
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        web.webViewClient = object : WebViewClient() {
            // (only the score sites stay here; any other link opens in the browser)
            override fun shouldOverrideUrlLoading(view: WebView, r: WebResourceRequest): Boolean {
                val h = r.url.host ?: return false
                if (h.endsWith("imslp.org") || h.endsWith("mutopiaproject.org") || h.endsWith("imslp.eu") || h.endsWith("petruccimusiclibrary.ca")) return false
                if (!r.isForMainFrame) return false
                try { act.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, r.url)) } catch (_: Exception) {}
                return true
            }
        }
        // the PDF itself: WebView cannot show it, so it comes here — brought in with the page's cookies
        web.setDownloadListener { u, ua, disp, mime, _ -> fetch(u, ua, disp, mime) }
        web.loadUrl(url)
    }

    private fun fetch(url: String, ua: String?, disp: String?, mime: String?) {
        if (finished) return
        spin.visibility = View.VISIBLE; status.visibility = View.VISIBLE; status.text = "…"
        Thread {
            var file: File? = null; var fname = URLUtil.guessFileName(url, disp, mime ?: "application/pdf")
            try {
                var u = URL(url); var hops = 0
                var c: HttpURLConnection
                while (true) {
                    c = (u.openConnection() as HttpURLConnection).apply {
                        instanceFollowRedirects = false; connectTimeout = 20000; readTimeout = 60000
                        CookieManager.getInstance().getCookie(u.toString())?.let { setRequestProperty("Cookie", it) }
                        if (ua != null) setRequestProperty("User-Agent", ua)
                    }
                    val code = c.responseCode
                    if (code in 300..399 && hops++ < 8) { u = URL(u, c.getHeaderField("Location")); c.disconnect(); continue }
                    if (code !in 200..299) throw Exception("HTTP $code")
                    break
                }
                if (!fname.lowercase().endsWith(".pdf") && (c.contentType ?: mime ?: "").contains("pdf")) fname = fname.substringBeforeLast('.') + ".pdf"
                val f = File(incoming, "dl-" + System.currentTimeMillis() + "-" + fname.replace(Regex("[\\\\/:*?\"<>|]"), " "))
                val total = c.contentLengthLong
                c.inputStream.use { inp -> f.outputStream().use { out ->
                    val buf = ByteArray(1 shl 16); var got = 0L; var n: Int; var last = 0L
                    while (inp.read(buf).also { n = it } > 0) {
                        out.write(buf, 0, n); got += n
                        val now = System.currentTimeMillis()
                        if (now - last > 250) { last = now; val t = if (total > 0) "${got * 100 / total}%" else "${got / 1_000_000} MB"; act.runOnUiThread { status.text = t } }
                    }
                } }
                file = f
            } catch (e: Exception) {
                act.runOnUiThread { spin.visibility = View.GONE; status.text = failText }
                return@Thread
            }
            act.runOnUiThread { finish(file, fname) }
        }.start()
    }

    // Back: the page's own back first, then close
    fun back(): Boolean {
        if (finished) return false
        if (web.canGoBack()) web.goBack() else finish(null, "")
        return true
    }
    val isOpen: Boolean get() = !finished

    private fun finish(file: File?, name: String) {
        if (finished) return
        finished = true
        parent.removeView(root)
        web.stopLoading(); web.destroy()
        done(file, name)
    }
}
