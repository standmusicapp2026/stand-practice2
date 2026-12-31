package app.stand.android

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.DataInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.UUID
import java.util.concurrent.Executors

// Play together and Send nearby over the same Wi-Fi, the same on Android, iPad and iPhone
// (ios/Stand/StandLan.swift is its twin; js/peermux.js joins it to the device's own way). The page
// sees the same words it always had (StandTogether.swift / StandNearbyShare.swift): this answers as
// "standLanTogether" and "standLanNear".
//
// Found with the network's own "who is here" (mDNS: NsdManager here, Bonjour on Apple):
//   _stand-lanplay._tcp (Play together) and _stand-lanshare._tcp (Send nearby);
//   the service's name "Stand-<tag>", its words t (tag), n (name), k (kind), v (1).
// On the wire, a plain TCP connection: frames of a 4-byte length (big-endian), one byte kind, then:
//   'H' {v, t, n, k} hello      'I' {..} an invitation / an offer   'A' {yes} the answer
//   'D' text (a word for the page)                                  'P' still here  'X' goodbye
//   'B' {id, name, size} a file begins   'C' its bytes   'E' {id} it ends   'K' {id, ok, error} it arrived
// Only devices whose person said yes exchange anything; nothing goes through the internet.
class StandLan(private val ctx: Context, private val svc: String, private val kind: String, private val dir: File,
               private val emit: (String, JSONObject) -> Unit) {
    // svc: "play" or "share"
    private val type = if (svc == "play") "_stand-lanplay._tcp." else "_stand-lanshare._tcp."
    private val main = Handler(Looper.getMainLooper())
    private val nsd by lazy { ctx.getSystemService(Context.NSD_SERVICE) as NsdManager }
    val tag: String = UUID.randomUUID().toString().replace("-", "").take(10)
    private var name = "Stand"
    private var visible = false
    private var looking = false
    private var active = true
    private var started = false

    // ---------- being seen, and looking ----------
    private var server: ServerSocket? = null
    private var regListener: NsdManager.RegistrationListener? = null
    private var regName = ""
    private var discListener: NsdManager.DiscoveryListener? = null
    private var multicast: WifiManager.MulticastLock? = null
    data class Found(val tag: String, val name: String, val kind: String, val host: InetAddress, val port: Int)
    private val found = HashMap<String, Found>()       // by tag
    private val resolving = ArrayDeque<NsdServiceInfo>()
    private var resolveBusy = false

    fun op(body: JSONObject) {
        when (body.optString("op")) {
            "start" -> { val n = body.optString("name").trim(); name = (if (n.isEmpty()) "Stand $kind" else n).take(40); visible = body.optBoolean("visible", true); started = true; refresh() }
            "look" -> { looking = body.optBoolean("on"); if (!looking) found.clear(); refresh(); report() }
            "testAt" -> if (BuildConfig.DEBUG) foundAt(body.optString("t"), body.optString("n"), body.optString("k"), body.optString("host"), body.optInt("port"))
            else -> if (svc == "play") playOp(body) else shareOp(body)
        }
    }
    fun setActive(on: Boolean) { active = on; refresh() }

    private fun refresh() {
        val adv = started && visible && active
        if (adv && (regListener == null || regName != name)) advertise() else if (!adv) unadvertise()
        val look = looking && active
        if (look && discListener == null) browse() else if (!look) unbrowse()
    }
    private fun ensureServer(): Int {
        server?.let { if (!it.isClosed) return it.localPort }
        val s = ServerSocket(0); server = s
        Thread({
            while (!s.isClosed) {
                val c = try { s.accept() } catch (_: Exception) { break }
                main.post { accepted(c) }
            }
        }, "lan-$svc-accept").apply { isDaemon = true; start() }
        return s.localPort
    }
    private fun advertise() {
        unadvertise()
        val port = try { ensureServer() } catch (_: Exception) { return }
        val info = NsdServiceInfo().apply {
            serviceName = "Stand-$tag"; serviceType = type; this.port = port
            setAttribute("t", tag); setAttribute("n", name.take(40)); setAttribute("k", kind); setAttribute("v", "1")
        }
        val l = object : NsdManager.RegistrationListener {
            override fun onServiceRegistered(i: NsdServiceInfo) {}
            override fun onRegistrationFailed(i: NsdServiceInfo, e: Int) { main.post { if (regListener === this) regListener = null } }
            override fun onServiceUnregistered(i: NsdServiceInfo) {}
            override fun onUnregistrationFailed(i: NsdServiceInfo, e: Int) {}
        }
        regListener = l; regName = name
        try { nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, l) } catch (_: Exception) { regListener = null }
    }
    private fun unadvertise() { regListener?.let { try { nsd.unregisterService(it) } catch (_: Exception) {} }; regListener = null }
    private fun browse() {
        try {
            multicast = (ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager).createMulticastLock("stand-lan-$svc").apply { setReferenceCounted(false); acquire() }
        } catch (_: Exception) {}
        val l = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(t: String) {}
            override fun onDiscoveryStopped(t: String) {}
            override fun onStartDiscoveryFailed(t: String, e: Int) { main.post { if (discListener === this) discListener = null } }
            override fun onStopDiscoveryFailed(t: String, e: Int) {}
            override fun onServiceFound(i: NsdServiceInfo) {
                val n = i.serviceName ?: return
                if (!n.startsWith("Stand-") || n == "Stand-$tag") return
                main.post { resolving.addLast(i); nextResolve() }
            }
            override fun onServiceLost(i: NsdServiceInfo) {
                val t = (i.serviceName ?: "").removePrefix("Stand-")
                main.post { if (found.remove(t) != null) report() }
            }
        }
        discListener = l
        try { nsd.discoverServices(type, NsdManager.PROTOCOL_DNS_SD, l) } catch (_: Exception) { discListener = null }
    }
    private fun unbrowse() {
        discListener?.let { try { nsd.stopServiceDiscovery(it) } catch (_: Exception) {} }; discListener = null
        try { multicast?.release() } catch (_: Exception) {}; multicast = null
        resolving.clear()
    }
    // (Android looks up one service at a time: the others wait their turn)
    @Suppress("DEPRECATION")
    private fun nextResolve() {
        if (resolveBusy || resolving.isEmpty() || discListener == null) return
        val i = resolving.removeFirst(); resolveBusy = true
        val done = { main.post { resolveBusy = false; nextResolve() } }
        try {
            nsd.resolveService(i, object : NsdManager.ResolveListener {
                override fun onResolveFailed(si: NsdServiceInfo, e: Int) { done() }
                override fun onServiceResolved(si: NsdServiceInfo) {
                    val a = si.attributes
                    val t = a["t"]?.let { String(it) } ?: (si.serviceName ?: "").removePrefix("Stand-")
                    val n = a["n"]?.let { String(it, Charsets.UTF_8) } ?: "Stand"
                    val k = a["k"]?.let { String(it) } ?: "iPad"
                    val host = si.host
                    main.post {
                        if (host != null && t != tag && discListener != null) { found[t] = Found(t, n, k, host, si.port); report() }
                    }
                    done()
                }
            })
        } catch (_: Exception) { done() }
    }
    private fun report() {
        val list = JSONArray()
        for (f in found.values.sortedBy { it.name }) list.put(JSONObject().put("id", f.tag).put("name", f.name).put("kind", f.kind))
        emit("peers", JSONObject().put("list", list))
    }
    // (tests: a device at a known address, as if it had been found)
    fun foundAt(t: String, n: String, k: String, host: String, port: Int) {
        Thread {
            val a = try { InetAddress.getByName(host) } catch (_: Exception) { null } ?: return@Thread
            main.post { found[t] = Found(t, n, k, a, port); report() }
        }.start()
    }

    // ---------- a connection ----------
    inner class Conn(val sock: Socket, val dialed: Boolean) {
        var theirTag = ""; var theirName = ""; var theirKind = ""
        @Volatile var closed = false
        var heard = System.currentTimeMillis()
        private val out: OutputStream = sock.getOutputStream()
        private val writer = Executors.newSingleThreadExecutor()
        var onFrame: ((Conn, Char, ByteArray) -> Unit)? = null
        var onClosed: ((Conn) -> Unit)? = null
        // file coming in
        var inId = ""; var inName = ""; var inSize = 0L; var inGot = 0L; var inFile: File? = null; var inOut: FileOutputStream? = null
        fun start() {
            try { sock.tcpNoDelay = true; sock.keepAlive = true } catch (_: Exception) {}
            Thread({
                try {
                    val din = DataInputStream(BufferedInputStream(sock.getInputStream(), 1 shl 16))
                    while (!closed) {
                        val len = din.readInt()
                        if (len < 1 || len > 8 * 1024 * 1024) break
                        val b = ByteArray(len); din.readFully(b)
                        heard = System.currentTimeMillis()
                        val k = (b[0].toInt() and 0xff).toChar(); val p = b.copyOfRange(1, b.size)
                        if (k == 'C') chunkIn(p) else main.post { if (!closed) onFrame?.invoke(this, k, p) }
                    }
                } catch (_: Exception) {}
                main.post { close() }
            }, "lan-$svc-read").apply { isDaemon = true; start() }
        }
        fun send(kind: Char, payload: ByteArray) {
            if (closed) return
            val f = ByteArray(5 + payload.size)
            val n = payload.size + 1
            f[0] = (n ushr 24).toByte(); f[1] = (n ushr 16).toByte(); f[2] = (n ushr 8).toByte(); f[3] = n.toByte(); f[4] = kind.code.toByte()
            System.arraycopy(payload, 0, f, 5, payload.size)
            writer.execute { try { out.write(f); out.flush() } catch (_: Exception) { main.post { close() } } }
        }
        fun json(kind: Char, o: JSONObject) = send(kind, o.toString().toByteArray(Charsets.UTF_8))
        // (from a sending thread: waits until the piece is on its way — a big file never piles up in memory)
        fun sendWaiting(kind: Char, payload: ByteArray): Boolean {
            if (closed) return false
            val n = payload.size + 1
            val f = ByteArray(5 + payload.size)
            f[0] = (n ushr 24).toByte(); f[1] = (n ushr 16).toByte(); f[2] = (n ushr 8).toByte(); f[3] = n.toByte(); f[4] = kind.code.toByte()
            System.arraycopy(payload, 0, f, 5, payload.size)
            return try { writer.submit { out.write(f) }.get(); true } catch (_: Exception) { main.post { close() }; false }
        }
        private var inLast = -1.0
        fun resetIn() { inLast = -1.0 }
        // (bytes of a file: written straight to its file on the reading thread)
        private fun chunkIn(p: ByteArray) {
            val o = inOut ?: return
            try { o.write(p); inGot += p.size } catch (_: Exception) { main.post { close() }; return }
            val got = inGot; val size = inSize; val nm = inName
            val fr = if (size > 0) got.toDouble() / size else 1.0
            if (fr - inLast >= 0.02 || got == size) { inLast = fr; main.post { progressIn(this, nm, got, size) } }
        }
        fun close() {
            if (closed) return
            closed = true
            try { send('X', ByteArray(0)) } catch (_: Exception) {}
            writer.execute { try { sock.close() } catch (_: Exception) {} }
            writer.shutdown()
            try { inOut?.close() } catch (_: Exception) {}; inFile?.delete(); inOut = null; inFile = null
            onClosed?.invoke(this)
        }
    }
    private fun dial(f: Found, ready: (Conn?) -> Unit) {
        Thread {
            val s = try { Socket().apply { connect(InetSocketAddress(f.host, f.port), 5000) } } catch (_: Exception) { null }
            main.post {
                if (s == null) { ready(null); return@post }
                val c = Conn(s, true); c.theirTag = f.tag; c.theirName = f.name; c.theirKind = f.kind
                c.start(); c.json('H', hello()); ready(c)
            }
        }.start()
    }
    private fun hello() = JSONObject().put("v", 1).put("t", tag).put("n", name).put("k", kind)
    private fun accepted(s: Socket) {
        val c = Conn(s, false)
        c.onFrame = { cc, k, p -> incoming(cc, k, p) }
        c.onClosed = { cc -> closedIn(cc) }
        c.start(); c.json('H', hello())
        // (nothing said within a while: let go)
        main.postDelayed({ if (!c.closed && c.theirTag.isEmpty()) c.close() }, 8000)
    }
    private fun text(p: ByteArray) = String(p, Charsets.UTF_8)
    private fun obj(p: ByteArray) = try { JSONObject(text(p)) } catch (_: Exception) { JSONObject() }
    private fun ticker() {
        // keepalive: a word every 2 s; nothing heard for 10 s: gone
        main.postDelayed({
            val now = System.currentTimeMillis()
            for (c in allConns()) { if (now - c.heard > 10000) c.close() else c.send('P', ByteArray(0)) }
            if (allConns().isNotEmpty()) ticker() else tickOn = false
        }, 2000)
    }
    private var tickOn = false
    private fun tick() { if (!tickOn) { tickOn = true; ticker() } }
    private fun allConns(): List<Conn> = (play.values + asking.values + listOfNotNull(pending, target, from)).filter { !it.closed }.distinct()

    // ---------- files going out (both services): pieces of 256 KB, one file at a time per connection ----------
    private val outTmp = HashMap<String, Pair<File, String>>()   // id -> (temp file, name)
    private fun fileBegin(b: JSONObject) {
        val id = b.optString("id"); val f = File(dir, "lan-out-" + id.filter { it.isLetterOrDigit() })
        try { f.writeBytes(ByteArray(0)) } catch (_: Exception) { emit("sent", JSONObject().put("id", id).put("error", "Could not prepare the file.")); return }
        outTmp[id] = f to b.optString("name", id)
        if (svc == "play") outTo[id] = (0 until (b.optJSONArray("to")?.length() ?: 0)).map { b.optJSONArray("to")!!.optString(it) }
    }
    private val outTo = HashMap<String, List<String>>()
    private fun fileChunk(b: JSONObject) {
        val id = b.optString("id"); val t = outTmp[id] ?: return
        try { t.first.appendBytes(android.util.Base64.decode(b.optString("data"), android.util.Base64.DEFAULT)) }
        catch (_: Exception) { outTmp.remove(id); t.first.delete(); emit("sent", JSONObject().put("id", id).put("error", "There is not enough space on this device.")); return }
        emit("chunk", JSONObject().put("id", id))
    }
    private class Sending(val id: String, val file: File, val name: String, var left: Int, var err: String?)
    private val waitingK = HashMap<String, MutableList<Pair<Conn, Sending>>>()   // file id -> who still has to say it arrived
    private fun sendFile(id: String, file: File, name: String, to: List<Conn>, temp: Boolean) {
        if (to.isEmpty()) { if (temp) file.delete(); emit("sent", JSONObject().put("id", id).put("error", "The other device is no longer connected.")); return }
        val s = Sending(id, file, name, to.size, null)
        for (c in to) {
            waitingK.getOrPut(id) { mutableListOf() }.add(c to s)
            Thread {
                try {
                    val size = file.length()
                    c.send('B', JSONObject().put("id", id).put("name", name).put("size", size).toString().toByteArray(Charsets.UTF_8))
                    var sent = 0L; var last = -1.0
                    file.inputStream().use { inp ->
                        val buf = ByteArray(256 * 1024)
                        while (!c.closed) {
                            val n = inp.read(buf); if (n <= 0) break
                            if (!c.sendWaiting('C', buf.copyOf(n))) break
                            sent += n
                            val f = if (size > 0) sent.toDouble() / size else 1.0
                            if (f - last >= 0.02 || f >= 1) { last = f; val pid = c.theirTag; main.post { emit("progress", JSONObject().put("id", id).put("to", pid).put("f", f).put("dir", "out")) } }
                        }
                    }
                    c.send('E', JSONObject().put("id", id).toString().toByteArray(Charsets.UTF_8))
                } catch (_: Exception) { main.post { c.close() } }
            }.start()
        }
        tempOf[id] = temp
    }
    private val tempOf = HashMap<String, Boolean>()
    private fun gotK(c: Conn, o: JSONObject) {
        val id = o.optString("id"); val list = waitingK[id] ?: return
        val it = list.firstOrNull { it.first === c } ?: return
        list.remove(it); val s = it.second
        if (!o.optBoolean("ok", true) && s.err == null) s.err = o.optString("error", "failed")
        s.left -= 1; if (s.left == 0) finishSend(s)
    }
    private fun dropWaits(c: Conn) {
        for ((_, list) in waitingK.toList()) for (it in list.filter { x -> x.first === c }) {
            list.remove(it); val s = it.second; if (s.err == null) s.err = "The connection was lost."; s.left -= 1; if (s.left == 0) finishSend(s)
        }
    }
    private fun finishSend(s: Sending) {
        waitingK.remove(s.id); if (tempOf.remove(s.id) == true) s.file.delete()
        val r = JSONObject().put("id", s.id); s.err?.let { r.put("error", it) }; emit("sent", r)
    }
    // a file coming in: begin / end (its bytes are written as they come, by the reading thread)
    private fun fileIn(c: Conn, k: Char, o: JSONObject, allowed: Long = Long.MAX_VALUE): Boolean {
        if (k == 'B') {
            val nm = o.optString("name", "file"); val size = o.optLong("size", 0)
            if (size > allowed) { c.json('K', JSONObject().put("id", o.optString("id")).put("ok", false).put("error", "more than was said")); return false }
            val ext = if (svc == "play") "standplay" else (try { JSONObject(nm).optString("ext", "bin") } catch (_: Exception) { "bin" }).filter { it.isLetterOrDigit() }.take(8).ifEmpty { "bin" }
            val f = File(dir, (if (svc == "play") "play-" else "near-") + UUID.randomUUID().toString() + "." + ext)
            c.inId = o.optString("id"); c.inName = nm; c.inSize = size; c.inGot = 0; c.inFile = f; c.resetIn()
            c.inOut = try { FileOutputStream(f) } catch (_: Exception) { null }
            return true
        }
        if (k == 'E') {
            val f = c.inFile; val ok = c.inOut != null && f != null && c.inGot == c.inSize
            try { c.inOut?.close() } catch (_: Exception) {}
            c.inOut = null; c.inFile = null
            c.json('K', JSONObject().put("id", c.inId).put("ok", ok))
            if (ok) fileArrived(c, c.inName, f!!, c.inSize) else { f?.delete(); fileFailed(c, c.inName) }
            return true
        }
        return false
    }

    // ================= Play together =================
    private val play = LinkedHashMap<String, Conn>()      // joined: by their tag
    private var joinedTo: String? = null                   // the host this one said yes to
    private val asking = HashMap<String, Conn>()           // invitations sent, waiting for the answer
    private var pending: Conn? = null                       // an invitation here, waiting for the person
    private var pendingTimer: Runnable? = null
    private fun playOp(b: JSONObject) {
        when (b.optString("op")) {
            "invite" -> {
                val t = b.optString("to"); val f = found[t]
                if (play.containsKey(t)) { emit("joined", JSONObject().put("id", t).put("name", play[t]!!.theirName)); return }
                if (f == null) { emit("invited", JSONObject().put("to", t).put("ok", false).put("why", "gone")); return }
                val ctx = b.optJSONObject("ctx") ?: JSONObject()
                ctx.put("n", name).put("k", kind).put("t", tag)
                dial(f) { c ->
                    if (c == null) { emit("invited", JSONObject().put("to", t).put("ok", false).put("why", "noconnect")); return@dial }
                    c.onFrame = { cc, k, p -> incoming(cc, k, p) }; c.onClosed = { cc -> closedIn(cc) }
                    asking[t] = c; c.json('I', ctx); tick()
                    main.postDelayed({ if (asking[t] === c) { asking.remove(t); c.close(); emit("invited", JSONObject().put("to", t).put("ok", false).put("why", "noanswer")) } }, 45000)
                }
            }
            "answer" -> {
                val c = pending ?: return; pending = null; pendingTimer?.let { main.removeCallbacks(it) }
                val yes = b.optBoolean("yes")
                c.json('A', JSONObject().put("yes", yes))
                if (!yes) { main.postDelayed({ c.close() }, 500); return }
                play[c.theirTag]?.let { if (it !== c) { it.onClosed = null; it.close() } }
                play[c.theirTag] = c; joinedTo = c.theirTag; tick()
                emit("joined", JSONObject().put("id", c.theirTag).put("name", c.theirName))
            }
            "send" -> {
                val data = b.optString("data").toByteArray(Charsets.UTF_8); if (data.size > 60 * 1024) return
                val to = b.optString("to", "")
                val list = when { to.isNotEmpty() -> listOfNotNull(play[to]); joinedTo != null && play[joinedTo!!] != null -> listOf(play[joinedTo!!]!!); else -> play.values.toList() }
                for (c in list) c.send('D', data)
            }
            "fileBegin" -> fileBegin(b)
            "fileChunk" -> fileChunk(b)
            "fileEnd" -> {
                val id = b.optString("id"); val t = outTmp.remove(id) ?: return
                val to = outTo.remove(id) ?: emptyList()
                val all = if (joinedTo != null && play[joinedTo!!] != null) listOf(play[joinedTo!!]!!) else play.values.toList()
                sendFile(id, t.first, t.second, if (to.isEmpty()) all else to.mapNotNull { play[it] }, true)
            }
            "leave" -> {
                for (c in play.values.toList() + asking.values.toList()) { c.onClosed = null; c.close() }
                play.clear(); asking.clear(); joinedTo = null
            }
            "drop" -> { val t = b.optString("id"); play.remove(t)?.let { it.onClosed = null; it.close() }; if (joinedTo == t) joinedTo = null }
        }
    }

    // ================= Send nearby =================
    private var target: Conn? = null; private var targetUp = false
    private var from: Conn? = null; private var fromUp = false
    private var allowed = 0L; private var gotBytes = 0L
    private fun shareOp(b: JSONObject) {
        when (b.optString("op")) {
            "offer" -> {
                val t = b.optString("to"); val f = found[t] ?: run { emit("offer", JSONObject().put("ok", false).put("why", "gone")); return }
                val ctx = b.optJSONObject("ctx") ?: JSONObject(); ctx.put("n", name).put("k", kind)
                if (ctx.toString().length > 4000) { emit("offer", JSONObject().put("ok", false).put("why", "big")); return }
                target?.let { it.onClosed = null; it.close() }; target = null; targetUp = false
                dial(f) { c ->
                    if (c == null) { emit("offer", JSONObject().put("ok", false).put("why", "noconnect")); return@dial }
                    c.onFrame = { cc, k, p -> incoming(cc, k, p) }; c.onClosed = { cc -> closedIn(cc) }
                    target = c; c.json('I', ctx); tick()
                    main.postDelayed({ if (target === c && !targetUp) { target = null; c.onClosed = null; c.close(); emit("offer", JSONObject().put("ok", false).put("why", "noanswer")) } }, 62000)
                }
            }
            "answer" -> {
                val c = pending ?: return; pending = null; pendingTimer?.let { main.removeCallbacks(it) }
                val yes = b.optBoolean("yes"); c.json('A', JSONObject().put("yes", yes))
                if (!yes) { main.postDelayed({ c.close() }, 500); return }
                from = c; fromUp = true; allowed = b.optLong("bytes", 0) + 64L * 1024 * 1024; gotBytes = 0; tick()
                emit("connected", JSONObject())
            }
            "fileBegin" -> fileBegin(b)
            "fileChunk" -> fileChunk(b)
            "fileEnd" -> { val id = b.optString("id"); val t = outTmp.remove(id) ?: return; sendFile(id, t.first, t.second, listOfNotNull(target?.takeIf { targetUp && !it.closed }), true) }
            "say" -> {
                val c = if (b.optString("to") == "from") from else target
                c?.takeIf { !it.closed }?.send('D', b.optString("data").toByteArray(Charsets.UTF_8))
            }
            "end" -> {
                for (c in listOfNotNull(target, from)) { c.onClosed = null; c.close() }
                target = null; from = null; targetUp = false; fromUp = false
                for ((id, t) in outTmp) t.first.delete(); outTmp.clear()
            }
        }
    }

    // ================= what comes in =================
    private fun incoming(c: Conn, k: Char, p: ByteArray) {
        when (k) {
            'H' -> { val o = obj(p); c.theirTag = o.optString("t").take(20); c.theirName = o.optString("n").take(40); c.theirKind = o.optString("k", "iPad").take(20) }
            'P' -> {}
            'X' -> c.close()
            'I' -> {
                // an invitation (or an offer): one at a time; never while sending or receiving
                if (c.theirTag.isEmpty() || pending != null || (svc == "share" && (from != null || target != null))) { c.json('A', JSONObject().put("yes", false)); main.postDelayed({ c.close() }, 500); return }
                val o = obj(p)
                pending = c
                o.put("n", o.optString("n", c.theirName).take(40))
                if (svc == "play") o.put("from", c.theirTag)
                emit("invite", o)
                val r = Runnable { if (pending === c) { pending = null; c.json('A', JSONObject().put("yes", false)); c.close(); emit("inviteGone", JSONObject()) } }
                pendingTimer = r; main.postDelayed(r, if (svc == "play") 38000 else 55000)
            }
            'A' -> {
                val yes = obj(p).optBoolean("yes")
                if (svc == "play") {
                    val t = c.theirTag; if (asking[t] !== c) return
                    asking.remove(t)
                    if (yes) { play[t]?.let { if (it !== c) { it.onClosed = null; it.close() } }; play[t] = c; emit("joined", JSONObject().put("id", t).put("name", c.theirName)) }
                    else { c.onClosed = null; c.close(); emit("invited", JSONObject().put("to", t).put("ok", false).put("why", "declined")) }
                } else if (c === target) {
                    if (yes) { targetUp = true; emit("offer", JSONObject().put("ok", true)) }
                    else { target = null; c.onClosed = null; c.close(); emit("offer", JSONObject().put("ok", false).put("why", "noanswer")) }
                }
            }
            'D' -> {
                if (p.size > 64 * 1024) return
                if (svc == "play") { if (play[c.theirTag] === c) emit("said", JSONObject().put("from", c.theirTag).put("data", text(p))) }
                else if (c === from || c === target) emit("said", JSONObject().put("data", text(p)).put("dir", if (c === from) "in" else "out"))
            }
            'B', 'E' -> {
                val ok = if (svc == "play") play[c.theirTag] === c else c === from
                if (!ok) { if (k == 'B') c.json('K', JSONObject().put("id", obj(p).optString("id")).put("ok", false)); return }
                fileIn(c, k, obj(p), if (svc == "share") allowed - gotBytes else Long.MAX_VALUE)
            }
            'K' -> gotK(c, obj(p))
        }
    }
    private fun progressIn(c: Conn, nm: String, got: Long, size: Long) {
        val f = got.toDouble() / size
        if (svc == "play") emit("progress", JSONObject().put("name", nm).put("from", c.theirTag).put("f", f).put("dir", "in"))
        else emit("progress", JSONObject().put("name", nm).put("f", f).put("dir", "in").put("done", got).put("of", size))
    }
    private fun fileArrived(c: Conn, nm: String, f: File, size: Long) {
        val path = "/__incoming/" + android.net.Uri.encode(f.name)
        if (svc == "play") emit("file", JSONObject().put("name", nm).put("from", c.theirTag).put("path", path))
        else {
            gotBytes += size
            if (gotBytes > allowed) { f.delete(); emit("file", JSONObject().put("name", nm).put("error", "more than was said")); c.close(); return }
            emit("file", JSONObject().put("name", nm).put("path", path).put("size", size))
        }
    }
    private fun fileFailed(c: Conn, nm: String) {
        if (svc == "play") emit("file", JSONObject().put("name", nm).put("from", c.theirTag).put("error", "failed"))
        else emit("file", JSONObject().put("name", nm).put("error", "failed"))
    }
    private fun closedIn(c: Conn) {
        dropWaits(c)
        if (pending === c) { pending = null; pendingTimer?.let { main.removeCallbacks(it) }; emit("inviteGone", JSONObject()) }
        if (svc == "play") {
            val t = c.theirTag
            if (asking[t] === c) { asking.remove(t); emit("invited", JSONObject().put("to", t).put("ok", false).put("why", "noconnect")) }
            if (play[t] === c) { play.remove(t); if (joinedTo == t) joinedTo = null; emit("left", JSONObject().put("id", t)) }
        } else {
            if (c === target) { val up = targetUp; target = null; targetUp = false; if (up) emit("gone", JSONObject().put("dir", "out")) else emit("offer", JSONObject().put("ok", false).put("why", "noconnect")) }
            if (c === from) { from = null; if (fromUp) emit("gone", JSONObject().put("dir", "in")); fromUp = false }
        }
    }

    fun shutdown() {
        unadvertise(); unbrowse()
        for (c in allConns()) { c.onClosed = null; c.close() }
        try { server?.close() } catch (_: Exception) {}; server = null
    }
}
