package app.stand.android

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import android.provider.DocumentsContract
import androidx.core.content.FileProvider
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import java.io.File
import java.io.IOException

// Stand on Android: the same web part as on the iPad (index.html, js, css…), in a WebView.
// The files are served from inside the app at https://appassets.androidplatform.net/ (a secure
// address: the microphone, IndexedDB and modules all work there). What only the device can do
// (keeping the screen on, turning the screen) comes through a small bridge with the same names
// the iPad uses (window.webkit.messageHandlers.standX), so the page needs no Android branches.
class MainActivity : Activity() {

    private lateinit var web: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingMic: PermissionRequest? = null
    private var pendingRes: Array<String> = emptyArray()
    private var lastBack = 0L
    private var probed = false
    private lateinit var standFiles: StandFiles
    private val saveQueue = java.util.concurrent.Executors.newSingleThreadExecutor()
    // the folder chosen to bring scores from (its files by their path inside it)
    private val picked = HashMap<String, Uri>()
    private val incoming: File get() = File(cacheDir, "incoming").apply { mkdirs() }
    private val scanOk: Boolean by lazy { GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(this) == ConnectionResult.SUCCESS }

    companion object {
        const val HOST = "appassets.androidplatform.net"
        const val START = "https://$HOST/index.html"
        const val PICK_FILES = 41
        const val ASK_MIC = 42
        const val PICK_TREE = 43
        const val PICK_DOCS = 44
        const val SCAN = 45
        // only the bridges this version has: the page checks for each one before using it
        val HANDLERS = listOf("standAwake", "standOrientation", "standDiag", "standPickFolder", "standSave", "standBusy", "standDrive", "standScan", "standDone")
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        // (in a frame: a WebView does not move its page for its own padding, the frame does)
        val frame = android.widget.FrameLayout(this)
        frame.setBackgroundColor(0xFFF3F4F7.toInt())
        frame.addView(web, android.widget.FrameLayout.LayoutParams(-1, -1))
        setContentView(frame)
        standFiles = StandFiles(this) { f, j -> send(f, j) }
        standFiles.onShare = { list -> shareFiles(list.map { FileProvider.getUriForFile(this, "$packageName.files", it) }) }

        // the system bars never cover Stand's own bars: the page sits between them
        frame.setOnApplyWindowInsetsListener { v, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val b = insets.getInsets(android.view.WindowInsets.Type.systemBars() or android.view.WindowInsets.Type.displayCutout())
                v.setPadding(b.left, b.top, b.right, b.bottom)
            } else {
                @Suppress("DEPRECATION")
                v.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop, insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
            }
            insets
        }

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = true
            textZoom = 100                 // (Stand sizes its own text: the system's text size would break the layout)
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            loadWithOverviewMode = false
            useWideViewPort = true
            offscreenPreRaster = true
        }
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false
        web.setBackgroundColor(0xFFF3F4F7.toInt())

        val loader = WebViewAssetLoader.Builder()
            .setDomain(HOST)
            .addPathHandler("/", WwwHandler())
            .build()

        web.addJavascriptInterface(Bridge(), "StandAndroid")
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, startScript(), setOf("https://$HOST"))
        }

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                if (request.url.host == HOST) loader.shouldInterceptRequest(request.url) else null

            // links out of Stand open in the browser (or the app they belong to)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == HOST) return false
                try { startActivity(Intent(Intent.ACTION_VIEW, request.url)) } catch (_: ActivityNotFoundException) {}
                return true
            }

            // (an old WebView without the start script: the same script, as early as it can go)
            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) view.evaluateJavascript(startScript(), null)
            }

            // (test builds started by the build workflow: Stand walks through itself)
            override fun onPageFinished(view: WebView, url: String?) {
                if (BuildConfig.DEBUG && intent?.getBooleanExtra("probe", false) == true && !probed) {
                    probed = true
                    val js = try { assets.open("probe.js").bufferedReader().readText() } catch (_: IOException) { null }
                    if (js != null) view.postDelayed({ view.evaluateJavascript(js, null) }, 1500)
                }
            }

            // the page's process stopped (memory): Stand opens again, nothing is lost (it is all in IndexedDB)
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                recreate(); return true
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            // the tuner and recording ask for the microphone: Android asks the person once
            // (the camera too: recording yourself on video, the phone as a camera for the tablet)
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val res = request.resources.filter { it == PermissionRequest.RESOURCE_AUDIO_CAPTURE || it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }
                    if (res.isEmpty()) { request.deny(); return@runOnUiThread }
                    val need = res.map { if (it == PermissionRequest.RESOURCE_AUDIO_CAPTURE) Manifest.permission.RECORD_AUDIO else Manifest.permission.CAMERA }
                        .filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
                    if (need.isEmpty()) request.grant(res.toTypedArray())
                    else { pendingMic = request; pendingRes = res.toTypedArray(); requestPermissions(need.toTypedArray(), ASK_MIC) }
                }
            }

            // "Add scores": the system's file picker (PDFs and pictures, several at once)
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                val types = params.acceptTypes.flatMap { it.split(",") }.map { it.trim() }.filter { it.isNotEmpty() }
                    .map { if (it.startsWith(".")) MimeTypeMap.getSingleton().getMimeTypeFromExtension(it.drop(1)) ?: "*/*" else it }
                    .distinct()
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = if (types.size == 1) types[0] else "*/*"
                    if (types.size > 1) putExtra(Intent.EXTRA_MIME_TYPES, types.toTypedArray())
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                }
                return try { startActivityForResult(intent, PICK_FILES); true }
                catch (_: ActivityNotFoundException) { fileCallback = null; false }
            }

            override fun onConsoleMessage(m: android.webkit.ConsoleMessage): Boolean {
                if (BuildConfig.DEBUG || m.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) Log.d("Stand", "${m.message()} (${m.sourceId()}:${m.lineNumber()})")
                return true
            }
        }

        // (always the page itself: Stand keeps everything in IndexedDB and opens where it was. A saved
        // WebView state brought back after Android closed the screen could come back blank)
        web.loadUrl(START)
    }

    // What the page sees before anything else runs: what this device can do, and the bridges
    private fun startScript(): String {
        val handlers = HANDLERS.joinToString(",") { "$it:{postMessage:function(m){try{StandAndroid.post('$it',JSON.stringify(m===undefined?null:m))}catch(e){}}}" }
        val v = try { packageManager.getPackageInfo(packageName, 0) } catch (_: Exception) { null }
        @Suppress("DEPRECATION")
        val build = if (Build.VERSION.SDK_INT >= 28) v?.longVersionCode ?: 0 else (v?.versionCode ?: 0).toLong()
        return """
            (function(){
              if (window.__standAndroid) return; window.__standAndroid = true;
              window.webkit = { messageHandlers: { $handlers } };
              window.standCaps = { native: true, android: true, version: '${v?.versionName ?: ""}', build: '$build', files: 3, folders: 1, pickAny: 1, pickFiles: 1, scan: $scanOk };
              window.__standErrs = [];
              window.addEventListener('error', function(e){ try { window.__standErrs.push(String(e.message) + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno); } catch (x) {} });
              window.addEventListener('unhandledrejection', function(e){ try { window.__standErrs.push('promise: ' + String(e.reason && e.reason.message || e.reason)); } catch (x) {} });
            })();
        """.trimIndent()
    }

    // The page's own files, from the app (assets/www)
    private inner class WwwHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            val rel = path.trimStart('/').ifEmpty { "index.html" }
            if (rel.contains("..")) return null
            // files Stand reads from outside itself: a folder chosen, a scan, its own backup
            val dec = { r: String -> r.split('/').joinToString("/") { Uri.decode(it) } }
            if (rel.startsWith("__picked/") || rel.startsWith("__incoming/") || rel.startsWith("__docs/")) {
                val inner = dec(rel.substringAfter('/'))
                val stream = try {
                    when {
                        rel.startsWith("__picked/") -> picked[inner]?.let { contentResolver.openInputStream(it) }
                        rel.startsWith("__incoming/") -> File(incoming, inner).takeIf { it.canonicalPath.startsWith(incoming.canonicalPath) && it.isFile }?.inputStream()
                        else -> standFiles.openDoc(inner)
                    }
                } catch (_: Exception) { null }
                return if (stream != null) WebResourceResponse(MimeTypeMap.getSingleton().getMimeTypeFromExtension(inner.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream", null, stream)
                else WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), null)
            }
            return try {
                val ext = rel.substringAfterLast('.', "").lowercase()
                val mime = when (ext) {
                    "js", "mjs" -> "text/javascript"; "css" -> "text/css"; "html" -> "text/html"
                    "json" -> "application/json"; "webmanifest" -> "application/manifest+json"
                    "svg" -> "image/svg+xml"; "wasm" -> "application/wasm"; "mp3" -> "audio/mpeg"
                    "bcmap", "pfb" -> "application/octet-stream"
                    else -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
                }
                val enc = if (mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("javascript")) "utf-8" else null
                WebResourceResponse(mime, enc, assets.open("www/$rel")).apply {
                    responseHeaders = mapOf("Cache-Control" to "no-cache", "Access-Control-Allow-Origin" to "*")
                }
            } catch (_: IOException) {
                WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), null)
            }
        }
    }

    // An answer to the page: window.<name>(json), as the iPad's app does
    private fun send(fn: String, payload: JSONObject) {
        val js = "window.$fn && window.$fn(" + payload.toString() + ")"
        runOnUiThread { web.evaluateJavascript(js, null) }
    }

    private fun shareFiles(uris: List<Uri>) {
        val i = if (uris.size == 1) Intent(Intent.ACTION_SEND).apply { putExtra(Intent.EXTRA_STREAM, uris[0]) }
                else Intent(Intent.ACTION_SEND_MULTIPLE).apply { putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(uris)) }
        i.type = "*/*"; i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        try { startActivity(Intent.createChooser(i, null)) } catch (_: ActivityNotFoundException) {}
    }

    // Google's own document scanner (it finds the page, straightens it and makes it clean)
    private fun startScan() {
        val opts = GmsDocumentScannerOptions.Builder()
            .setGalleryImportAllowed(true)
            .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
            .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
            .build()
        GmsDocumentScanning.getClient(opts).getStartScanIntent(this)
            .addOnSuccessListener { sender -> try { startIntentSenderForResult(sender, SCAN, null, 0, 0, 0) } catch (_: Exception) {} }
            .addOnFailureListener { e -> Log.w("Stand", "scanner: " + e.message) }
    }

    // Every file of the chosen folder (its sub-folders too), listed for the page
    private fun listTree(tree: Uri) {
        Thread {
            picked.clear()
            val out = JSONArray()
            val rootId = DocumentsContract.getTreeDocumentId(tree)
            var name = ""
            contentResolver.query(DocumentsContract.buildDocumentUriUsingTree(tree, rootId), arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) name = it.getString(0) ?: "" }
            val stack = ArrayDeque<Pair<String, String>>(); stack.add(rootId to "")
            var seen = 0
            while (stack.isNotEmpty() && seen < 20000) {
                val (docId, prefix) = stack.removeLast()
                val kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId)
                try {
                    contentResolver.query(kids, arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                        DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED), null, null, null)?.use { c ->
                        while (c.moveToNext()) {
                            val id = c.getString(0); val n = c.getString(1) ?: continue
                            if (n.startsWith(".")) continue
                            val rel = if (prefix.isEmpty()) n else "$prefix/$n"
                            if (c.getString(2) == DocumentsContract.Document.MIME_TYPE_DIR) { stack.add(id to rel); continue }
                            picked[rel] = DocumentsContract.buildDocumentUriUsingTree(tree, id); seen++
                            out.put(JSONObject().put("rel", rel).put("size", c.getLong(3)).put("mt", c.getLong(4) / 1000.0))
                        }
                    }
                } catch (_: Exception) {}
            }
            send("standFolder", JSONObject().put("name", name).put("files", out))
        }.start()
    }
    private fun listDocs(uris: List<Uri>) {
        Thread {
            picked.clear(); val out = JSONArray()
            for (u in uris) {
                var n = "file"; var size = 0L
                try { contentResolver.query(u, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME, android.provider.OpenableColumns.SIZE), null, null, null)?.use { if (it.moveToFirst()) { n = it.getString(0) ?: n; size = it.getLong(1) } } } catch (_: Exception) {}
                var rel = n; var k = 2; while (picked.containsKey(rel)) rel = "${k++}-$n"
                picked[rel] = u; out.put(JSONObject().put("rel", rel).put("size", size).put("mt", 0))
            }
            send("standFolder", JSONObject().put("name", "").put("files", out))
        }.start()
    }

    // Messages from the page (the same names as on the iPad)
    private inner class Bridge {
        @JavascriptInterface
        fun post(name: String, json: String?) {
            val body = try { if (json.isNullOrEmpty() || json == "null") JSONObject() else JSONObject(json) } catch (_: Exception) { JSONObject() }
            runOnUiThread {
                when (name) {
                    // the screen stays on while playing (the page says when nothing is going on)
                    "standAwake" -> if (body.optBoolean("on", true)) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                                    else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    // "landscape" keeps Stand sideways, "portrait" upright, "auto" follows the device
                    "standOrientation" -> requestedOrientation = when (body.optString("lock")) {
                        "landscape" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                        "portrait" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                        else -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
                    }
                    "standDiag" -> Log.i("Stand", body.toString())
                    // (one after another, in order: a piece never arrives before its file is begun)
                    "standSave" -> saveQueue.execute { standFiles.save(body) }
                    "standBusy" -> {}
                    // a folder of scores (from another app, a folder of PDFs, a Stand backup): chosen once
                    "standPickFolder" -> if (body.optBoolean("files")) {
                        startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE); type = "*/*"; putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/pdf", "image/*", "application/zip", "application/octet-stream"))
                        }, PICK_DOCS)
                    } else startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), PICK_TREE)
                    // the newest backup, to Google Drive (Android's sheet; Drive is chosen in it)
                    "standDrive" -> Thread {
                        val list = standFiles.listUnder(body.optString("folder", "Backup"))
                        runOnUiThread { if (list.isEmpty()) android.widget.Toast.makeText(this@MainActivity, "There is no backup yet.", android.widget.Toast.LENGTH_LONG).show() else shareFiles(list) }
                    }.start()
                    "standScan" -> if (scanOk) startScan()
                    "standDone" -> body.optString("path").removePrefix("/__incoming/").let { n -> if (n.isNotEmpty() && !n.contains("/")) File(incoming, Uri.decode(n)).delete() }
                }
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == PICK_TREE || requestCode == PICK_DOCS) {
            if (resultCode != RESULT_OK || data == null) { send("standFolder", JSONObject().put("cancelled", true)); return }
            if (requestCode == PICK_TREE) data.data?.let { listTree(it) } ?: send("standFolder", JSONObject().put("cancelled", true))
            else {
                val uris = mutableListOf<Uri>()
                data.clipData?.let { c -> for (i in 0 until c.itemCount) uris.add(c.getItemAt(i).uri) }
                if (uris.isEmpty()) data.data?.let { uris.add(it) }
                listDocs(uris)
            }
            return
        }
        if (requestCode == SCAN) {
            val r = if (resultCode == RESULT_OK) GmsDocumentScanningResult.fromActivityResultIntent(data) else null
            val pages = r?.pages ?: return
            Thread {
                val stamp = System.currentTimeMillis(); val paths = JSONArray()
                pages.forEachIndexed { i, pg ->
                    val f = File(incoming, "scan-$stamp-${i + 1}-flat.jpg")
                    try { contentResolver.openInputStream(pg.imageUri)?.use { inp -> f.outputStream().use { inp.copyTo(it) } }; paths.put("/__incoming/" + f.name) } catch (_: Exception) {}
                }
                val name = "Scan " + java.text.SimpleDateFormat("d MMM yyyy HH.mm", java.util.Locale.getDefault()).format(java.util.Date()) + ".jpg"
                if (paths.length() > 0) send("standIncoming", JSONObject().put("paths", paths).put("name", name))
            }.start()
            return
        }
        if (requestCode == PICK_FILES) {
            val cb = fileCallback; fileCallback = null
            if (cb == null) return
            if (resultCode != RESULT_OK || data == null) { cb.onReceiveValue(null); return }
            val uris = mutableListOf<Uri>()
            data.clipData?.let { c -> for (i in 0 until c.itemCount) uris.add(c.getItemAt(i).uri) }
            if (uris.isEmpty()) data.data?.let { uris.add(it) }
            cb.onReceiveValue(uris.toTypedArray())
            return
        }
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        if (requestCode == ASK_MIC) {
            val req = pendingMic; pendingMic = null
            // (what was allowed is given; the page is told plainly about what was not)
            val ok = pendingRes.filter { r -> checkSelfPermission(if (r == PermissionRequest.RESOURCE_AUDIO_CAPTURE) Manifest.permission.RECORD_AUDIO else Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED }
            if (ok.size == pendingRes.size) req?.grant(pendingRes) else req?.deny()
            return
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    }

    // Back: closes what is open in Stand (as Esc does); twice in a row at the library leaves Stand
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val now = SystemClock.elapsedRealtime()
        if (now - lastBack < 600) { moveTaskToBack(true); return }
        lastBack = now
        web.evaluateJavascript("(function(){var e=new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,bubbles:true});(document.activeElement||document).dispatchEvent(e);return 1})()", null)
    }


    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}
