package app.stand.android

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Base64
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.Calendar
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

// What the iPad app does with its own parts of the iPad, done the Android way (ios/Stand/App.swift,
// StandReminders.swift): a small click felt in the hand, reminders of the practice plan, reading words
// (written with a pen, or the title at the top of a page), a photo's subject cut out, a page turned by
// a wink or a tap on the tablet. Everything stays on the tablet: Google's own readers (ML Kit) run on
// it, nothing is sent anywhere. Each part runs only while the page asks for it.
class StandExtras(private val act: Activity, private val send: (String, JSONObject) -> Unit) {
    private val main = Handler(Looper.getMainLooper())
    private val work = Executors.newSingleThreadExecutor()

    companion object {
        const val ASK_FACE = 7301
        const val ASK_NOTIFY = 7302
        fun hasFront(c: Context) = c.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_FRONT)
        fun hasTap(c: Context) = (c.getSystemService(Context.SENSOR_SERVICE) as? SensorManager)?.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION) != null
    }

    // Play services fetches the photo-subject reader once, in the background, so a cutout works the
    // first time it is asked for (a few seconds after Stand opens; nothing if it is already there)
    fun prepare() = main.postDelayed({
        try {
            com.google.android.gms.common.moduleinstall.ModuleInstall.getClient(act).installModules(
                com.google.android.gms.common.moduleinstall.ModuleInstallRequest.newBuilder().addApi(cutter).build())
        } catch (_: Throwable) {}
    }, 8000)

    // ---------- a small click in the hand (the page bar passing a bookmark) ----------
    fun tick() {
        try {
            val v = act.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
            if (!v.hasVibrator()) return
            if (Build.VERSION.SDK_INT >= 29) v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK))
            else @Suppress("DEPRECATION") v.vibrate(12)
        } catch (_: Exception) {}
    }

    // ---------- reminders of the weekly practice plan ----------
    private var pendingNotify: JSONArray? = null
    fun notify(body: JSONObject) {
        when (body.optString("op")) {
            "state" -> notifyState()
            "clear" -> { StandReminders.save(act, JSONArray()); StandReminders.scheduleAll(act) }
            "schedule" -> {
                val items = body.optJSONArray("items") ?: JSONArray()
                if (Build.VERSION.SDK_INT >= 33 && act.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    pendingNotify = items
                    act.getSharedPreferences("stand", 0).edit().putBoolean("notifyAsked", true).apply()
                    act.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), ASK_NOTIFY)
                } else applyNotify(items)
            }
        }
    }
    private fun applyNotify(items: JSONArray) {
        StandReminders.save(act, if (allowed()) items else JSONArray()); StandReminders.scheduleAll(act); notifyState()
    }
    private fun allowed() = (act.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < 33 || act.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
    private fun notifyState() {
        val asked = Build.VERSION.SDK_INT < 33 || act.getSharedPreferences("stand", 0).getBoolean("notifyAsked", false) || allowed()
        send("standNotifyState", JSONObject().put("allowed", allowed()).put("asked", asked))
    }

    // ---------- reading words: written with a pen, or the lines at the top of a page ----------
    private val reader by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }
    fun recognize(body: JSONObject) = work.execute { readNow(body) }
    private fun readNow(body: JSONObject) {
        val id = body.optString("id")
        val bmp = try { Base64.decode(body.optString("png"), Base64.DEFAULT).let { BitmapFactory.decodeByteArray(it, 0, it.size) } } catch (_: Exception) { null }
        if (bmp == null) { send("standRecognized", JSONObject().put("id", id).put("text", "")); return }
        // (a pen's word on a see-through picture: put on white, as on paper)
        val img = if (bmp.hasAlpha()) Bitmap.createBitmap(bmp.width, bmp.height, Bitmap.Config.ARGB_8888).also {
            val c = android.graphics.Canvas(it); c.drawColor(Color.WHITE); c.drawBitmap(bmp, 0f, 0f, null)
        } else bmp
        val lines = body.optBoolean("lines")
        reader.process(InputImage.fromBitmap(img, 0)).addOnSuccessListener { t ->
            if (lines) {
                val out = JSONArray(); val all = ArrayList<String>()
                val w = img.width.toDouble(); val h = img.height.toDouble()
                for (b in t.textBlocks) for (l in b.lines) {
                    val r = l.boundingBox ?: continue
                    val conf = try { l.confidence.toDouble() } catch (_: Throwable) { 0.8 }
                    out.put(JSONObject().put("s", l.text).put("x", r.left / w).put("y", r.top / h).put("w", r.width() / w).put("h", r.height() / h).put("c", conf))
                    all.add(l.text)
                }
                send("standRecognized", JSONObject().put("id", id).put("text", all.joinToString(" ")).put("lines", out))
            } else send("standRecognized", JSONObject().put("id", id).put("text", t.text.replace('\n', ' ').trim()))
        }.addOnFailureListener { send("standRecognized", JSONObject().put("id", id).put("text", "")) }
    }

    // ---------- a photo's subject cut out: a mask at the photo's own size, black where the subject is ----------
    private val cutter by lazy {
        SubjectSegmentation.getClient(SubjectSegmenterOptions.Builder().enableForegroundConfidenceMask().build())
    }
    fun cutout(body: JSONObject) = work.execute { cutNow(body) }
    private fun cutNow(body: JSONObject) {
        val id = body.optString("id")
        val fail = { send("standCutoutDone", JSONObject().put("id", id).put("png", "")) }
        val src = try { Base64.decode(body.optString("img"), Base64.DEFAULT).let { BitmapFactory.decodeByteArray(it, 0, it.size) } } catch (_: Exception) { null }
        if (src == null) { fail(); return }
        // (looked at no bigger than 1600 points across; the mask is then stretched to the photo's size)
        val k = min(1.0, 1600.0 / max(src.width, src.height))
        val small = if (k < 1) Bitmap.createScaledBitmap(src, (src.width * k).toInt().coerceAtLeast(1), (src.height * k).toInt().coerceAtLeast(1), true) else src
        try {
            cutter.process(InputImage.fromBitmap(small, 0)).addOnSuccessListener { r ->
                work.execute {
                    try {
                        val buf = r.foregroundConfidenceMask ?: run { fail(); return@execute }
                        buf.rewind()
                        val px = IntArray(small.width * small.height)
                        for (i in px.indices) { val a = (buf.get().coerceIn(0f, 1f) * 255).toInt(); px[i] = Color.argb(a, 0, 0, 0) }
                        var m = Bitmap.createBitmap(px, small.width, small.height, Bitmap.Config.ARGB_8888)
                        if (m.width != src.width || m.height != src.height) m = Bitmap.createScaledBitmap(m, src.width, src.height, true)
                        val o = ByteArrayOutputStream(); m.compress(Bitmap.CompressFormat.PNG, 100, o)
                        send("standCutoutDone", JSONObject().put("id", id).put("png", Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP)))
                    } catch (_: Throwable) { fail() }
                }
            }.addOnFailureListener { fail() }
        } catch (_: Throwable) { fail() }
    }

    // ---------- a tap on the tablet turns the page (StandTapper in App.swift) ----------
    private val sensors by lazy { act.getSystemService(Context.SENSOR_SERVICE) as SensorManager }
    private var tapOn = false
    private var tapSens = 0.6
    private val hist = ArrayDeque<Pair<Double, Double>>()
    private var pending: Double? = null
    private var lastTap = 0.0
    private val tapListener = object : SensorEventListener {
        override fun onAccuracyChanged(s: Sensor?, a: Int) {}
        override fun onSensorChanged(e: SensorEvent) {
            val g = 9.81
            val x = e.values[0] / g; val y = e.values[1] / g; val z = e.values[2] / g
            tapStep(sqrt(x * x + y * y + z * z), SystemClock.elapsedRealtimeNanos() / 1e9)
        }
    }
    fun tap(body: JSONObject) {
        tapSens = body.optDouble("sensitivity", 0.6)
        val on = body.optBoolean("on")
        if (on && !tapOn) {
            val s = sensors.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION) ?: return
            hist.clear(); pending = null
            tapOn = sensors.registerListener(tapListener, s, 10000)
        } else if (!on && tapOn) { sensors.unregisterListener(tapListener); tapOn = false }
    }
    private fun tapStep(m: Double, now: Double) {
        hist.addLast(now to m); while (hist.isNotEmpty() && now - hist.first().first > 0.6) hist.removeFirst()
        val s = tapSens.coerceIn(0.0, 1.0)
        val threshold = 0.9 - 0.55 * s
        if (pending == null && m >= threshold && now - lastTap > 0.6) pending = now
        val p = pending ?: return
        if (now - p < 0.15) return
        pending = null
        // quiet before the knock, and the knock dies away quickly
        val before = hist.filter { it.first < p - 0.03 && it.first >= p - 0.3 }.map { it.second }
        val after = hist.filter { it.first > p + 0.02 }.map { it.second }
        if (after.isEmpty()) return
        val avgBefore = if (before.isEmpty()) 0.0 else before.average()
        if (avgBefore < threshold * 0.2 && after.average() < threshold * 0.45) {
            lastTap = now; main.post { send("standTapEvent", JSONObject().put("type", "tap")) }
        }
    }

    // ---------- a wink turns the page (FaceTurner in App.swift), with the front camera ----------
    private var faceOn = false
    private var faceWanted = false
    private var faceSens = 0.65f
    private var faceTest = false
    private var provider: ProcessCameraProvider? = null
    private val owner = object : LifecycleOwner {
        val reg = LifecycleRegistry(this)
        override val lifecycle: Lifecycle get() = reg
    }
    private val detector by lazy {
        FaceDetection.getClient(FaceDetectorOptions.Builder()
            .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
            .setClassificationMode(FaceDetectorOptions.CLASSIFICATION_MODE_ALL)
            .setMinFaceSize(0.2f).build())
    }
    private var lastLook = 0L
    private var candidate: Pair<String, Double>? = null
    private var locked = false
    private var lastFire = 0.0
    private var lastLevels = 0.0
    private var smoothL: Float? = null
    private var smoothR: Float? = null
    private var lookSince: Double? = null
    private var awaySince: Double? = null

    fun face(body: JSONObject) {
        faceSens = body.optDouble("sensitivity", 0.65).toFloat()
        faceTest = body.optBoolean("test")
        faceWanted = body.optBoolean("on")
        if (faceWanted) startFace() else stopFace()
    }
    fun onPermission(code: Int, granted: Boolean) {
        if (code == ASK_FACE) { if (granted && faceWanted) startFace() else if (!granted) send("standFaceEvent", JSONObject().put("type", "unsupported")) }
        if (code == ASK_NOTIFY) { val items = pendingNotify ?: JSONArray(); pendingNotify = null; applyNotify(items) }
    }
    @androidx.annotation.OptIn(markerClass = [androidx.camera.core.ExperimentalGetImage::class])
    private fun startFace() {
        if (faceOn) return
        if (act.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            act.requestPermissions(arrayOf(Manifest.permission.CAMERA), ASK_FACE); return
        }
        faceOn = true
        val f = ProcessCameraProvider.getInstance(act)
        f.addListener({
            try {
                if (!faceOn) return@addListener
                val p = f.get(); provider = p
                // (battery: a small picture, the newest one only; a wink lasts several of them)
                val an = ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .setTargetResolution(android.util.Size(640, 480)).build()
                an.setAnalyzer(work) { proxy ->
                    val media = proxy.image
                    // (about 15 pictures a second are looked at: a wink lasts several of them, and the
                    // tablet keeps its strength for the music)
                    val tNow = SystemClock.elapsedRealtime()
                    if (media == null || tNow - lastLook < 62) { proxy.close(); return@setAnalyzer }
                    lastLook = tNow
                    detector.process(InputImage.fromMediaImage(media, proxy.imageInfo.rotationDegrees))
                        .addOnSuccessListener(work) { faces -> onFaces(faces.maxByOrNull { it.boundingBox.width() }) }
                        .addOnCompleteListener(work) { proxy.close() }
                }
                p.unbindAll()
                owner.reg.currentState = Lifecycle.State.RESUMED
                p.bindToLifecycle(owner, CameraSelector.DEFAULT_FRONT_CAMERA, an)
            } catch (_: Throwable) { faceOn = false; send("standFaceEvent", JSONObject().put("type", "unsupported")) }
        }, androidx.core.content.ContextCompat.getMainExecutor(act))
    }
    fun stopFace() {
        if (!faceOn) return
        faceOn = false
        try { provider?.unbindAll() } catch (_: Throwable) {}
        try { owner.reg.currentState = Lifecycle.State.CREATED } catch (_: Throwable) {}
        work.execute { candidate = null; locked = false; smoothL = null; smoothR = null; lookSince = null; awaySince = null }
    }
    // when Stand goes to the back, the camera is let go (and taken again when it comes back)
    fun pause() { if (faceOn) { stopFace(); faceWanted = true; resumeFace = true } }
    private var resumeFace = false
    fun resume() { if (resumeFace) { resumeFace = false; if (faceWanted) startFace() } }

    // Each picture (on the work thread). A wink is one eye closing while the other stays comparatively
    // open, judged by the difference between the two eyes (as on the iPad).
    private fun onFaces(f: com.google.mlkit.vision.face.Face?) {
        val now = SystemClock.elapsedRealtimeNanos() / 1e9
        val pl = f?.leftEyeOpenProbability; val pr = f?.rightEyeOpenProbability
        if (f == null || pl == null || pr == null) { candidate = null; lookSince = null; return }
        val rawL = 1f - pl; val rawR = 1f - pr
        val left = smoothL?.let { it * 0.3f + rawL * 0.7f } ?: rawL
        val right = smoothR?.let { it * 0.3f + rawR * 0.7f } ?: rawR
        smoothL = left; smoothR = right
        // looking at the tablet: the face turned toward it (the camera sits beside the screen)
        val yaw = abs(f.headEulerAngleY); val pitch = abs(f.headEulerAngleX)
        val look = lookingAt(yaw < 30 && pitch < 28, now)
        if (faceTest && now - lastLevels > 0.07) {
            lastLevels = now
            main.post { send("standFaceEvent", JSONObject().put("type", "levels").put("l", left.toDouble()).put("r", right.toDouble()).put("hand", false)
                .put("look", look).put("head", yaw.toDouble()).put("gaze", 0.0)) }
        }
        val s = faceSens.coerceIn(0f, 1f)
        // (Google's reader is less sure of a half-closed eye than the iPad's: a little more is asked)
        val closedNeeded = 0.32f - 0.18f * s
        val gapNeeded = 0.42f - 0.22f * s
        if (locked) { if ((left < 0.25f && right < 0.25f) || abs(left - right) < 0.1f) locked = false; return }
        val eye = when {
            right >= closedNeeded && right - left >= gapNeeded -> "right"
            left >= closedNeeded && left - right >= gapNeeded -> "left"
            else -> null
        }
        if (eye == null) { candidate = null; return }
        val c = candidate
        if (c != null && c.first == eye) {
            if (now - c.second >= 0.04 && now - lastFire > 0.35) {
                lastFire = now; locked = true; candidate = null
                main.post { send("standFaceEvent", JSONObject().put("type", "wink").put("eye", eye).put("look", look)) }
            }
        } else candidate = eye to now
    }
    private fun lookingAt(ok: Boolean, now: Double): Boolean {
        if (!ok) {
            val away = awaySince ?: now; awaySince = away
            val since = lookSince
            if (now - away < 0.2 && since != null) return now - since >= 0.6
            lookSince = null; return false
        }
        awaySince = null
        val since = lookSince ?: now; lookSince = since
        return now - since >= 0.6
    }
}

// The practice plan's reminders: each at its weekday and time, every week, kept when the tablet restarts.
object StandReminders {
    private const val CH = "plan"
    fun save(c: Context, items: JSONArray) { c.getSharedPreferences("stand", 0).edit().putString("planReminders", items.toString()).apply() }
    private fun load(c: Context) = try { JSONArray(c.getSharedPreferences("stand", 0).getString("planReminders", "[]")) } catch (_: Exception) { JSONArray() }
    private fun pi(c: Context, i: Int, flags: Int) = PendingIntent.getBroadcast(c, 4100 + i, Intent(c, StandReminderReceiver::class.java).putExtra("i", i), flags or PendingIntent.FLAG_IMMUTABLE)
    fun scheduleAll(c: Context) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        for (i in 0 until 60) pi(c, i, PendingIntent.FLAG_NO_CREATE)?.let { am.cancel(it); it.cancel() }
        val items = load(c)
        for (i in 0 until min(60, items.length())) schedule(c, i, items.optJSONObject(i) ?: continue)
    }
    fun schedule(c: Context, i: Int, it: JSONObject) {
        val cal = Calendar.getInstance()
        cal.set(Calendar.DAY_OF_WEEK, it.optInt("weekday", 2)); cal.set(Calendar.HOUR_OF_DAY, it.optInt("hour", 9))
        cal.set(Calendar.MINUTE, it.optInt("minute", 0)); cal.set(Calendar.SECOND, 0); cal.set(Calendar.MILLISECOND, 0)
        while (cal.timeInMillis <= System.currentTimeMillis() + 5000) cal.add(Calendar.DAY_OF_YEAR, 7)
        val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        // (at about that time, even when the tablet sleeps; to the minute needs a permission Google
        // keeps for alarm clocks, so a reminder may come a few minutes late when the tablet sleeps deeply)
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, pi(c, i, PendingIntent.FLAG_UPDATE_CURRENT))
    }
    fun show(c: Context, i: Int) {
        val it = load(c).optJSONObject(i) ?: return
        val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(CH, "Practice plan", NotificationManager.IMPORTANCE_DEFAULT))
        val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)
        val b = (if (Build.VERSION.SDK_INT >= 26) android.app.Notification.Builder(c, CH) else @Suppress("DEPRECATION") android.app.Notification.Builder(c))
            .setSmallIcon(R.drawable.ic_stat_stand).setContentTitle(it.optString("title", "Time to practise"))
            .setContentText(it.optString("body", "")).setContentIntent(open).setAutoCancel(true)
        try { nm.notify(4100 + i, b.build()) } catch (_: SecurityException) {}
        schedule(c, i, it)
    }
}
class StandReminderReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Intent.ACTION_BOOT_COMPLETED || i.action == "android.intent.action.MY_PACKAGE_REPLACED") StandReminders.scheduleAll(c)
        else StandReminders.show(c, i.getIntExtra("i", -1))
    }
}
