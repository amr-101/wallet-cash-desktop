package com.amryousri.cashtechsms

import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import kotlin.math.abs

/** كل منطق الربط: الإعدادات، الطابور، التوقيع HMAC، والإرسال لبرنامج الكمبيوتر. */
object Sync {
    private const val PREFS = "ct_sms"
    private val lock = Any()
    val DEFAULT_KEYWORDS = "جنيه,EGP,رصيد,تحويل,استلام,انستا,إنستا,instapay,vodafone,فودافون,cash,كاش"

    fun prefs(c: Context): SharedPreferences = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun hmac(secret: String, s: String): String {
        val m = Mac.getInstance("HmacSHA256")
        m.init(SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        return m.doFinal(s.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
    }

    fun sha(s: String): String =
        MessageDigest.getInstance("SHA-256").digest(s.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }

    fun paired(c: Context): Boolean = prefs(c).getString("secret", "").orEmpty().isNotEmpty()

    fun matches(c: Context, from: String, body: String): Boolean {
        val p = prefs(c)
        if (p.getBoolean("all", false)) return true
        val senders = p.getString("senders", "").orEmpty().split(",").map { it.trim().lowercase() }.filter { it.isNotEmpty() }
        if (senders.isNotEmpty() && senders.any { from.lowercase().contains(it) }) return true
        val kws = p.getString("keywords", DEFAULT_KEYWORDS).orEmpty().split(",").map { it.trim().lowercase() }.filter { it.isNotEmpty() }
        val b = body.lowercase()
        return kws.any { b.contains(it) }
    }

    /** man = رسالة مسترجعة يدوي من صندوق الوارد (1.2.0): البرنامج بيمنع المكرر وبيحطها في مراجعة المدير. */
    fun enqueue(c: Context, id: String, from: String, body: String, ts: Long, man: Boolean = false) {
        synchronized(lock) {
            val p = prefs(c)
            val arr = JSONArray(p.getString("queue", "[]"))
            for (i in 0 until arr.length()) if (arr.getJSONObject(i).getString("id") == id) return
            arr.put(JSONObject().put("id", id).put("from", from).put("body", body).put("ts", ts).put("man", man))
            logPut(p, id, from, body, ts, man)
            // سقف احتياطي: آخر 500 رسالة
            val out = JSONArray()
            val start = maxOf(0, arr.length() - 500)
            for (i in start until arr.length()) out.put(arr.get(i))
            p.edit().putString("queue", out.toString()).apply()
        }
    }

    fun queueSize(c: Context): Int = synchronized(lock) { JSONArray(prefs(c).getString("queue", "[]")).length() }

    /* ---- سجل حالة كل رسالة (آخر 300): q = لسه على الموبايل، sent = وصلت الكمبيوتر، err = فشل الإرسال (هيعيد) ---- */
    private val FINAL = setOf("done", "dup", "rej", "linked", "bad")

    private fun logPut(p: SharedPreferences, id: String, from: String, body: String, ts: Long, man: Boolean) {
        val arr = JSONArray(p.getString("log", "[]"))
        for (i in 0 until arr.length()) if (arr.getJSONObject(i).getString("id") == id) return
        arr.put(JSONObject().put("id", id).put("from", from).put("snip", body.take(90)).put("ts", ts).put("st", "q").put("tries", 0).put("err", "").put("pc", "").put("man", man))
        val out = JSONArray()
        for (i in maxOf(0, arr.length() - 300) until arr.length()) out.put(arr.get(i))
        p.edit().putString("log", out.toString()).apply()
    }

    private fun logUpdate(p: SharedPreferences, id: String, f: (JSONObject) -> Unit) = synchronized(lock) {
        val arr = JSONArray(p.getString("log", "[]"))
        for (i in 0 until arr.length()) { val o = arr.getJSONObject(i); if (o.getString("id") == id) f(o) }
        p.edit().putString("log", arr.toString()).apply()
    }

    fun log(c: Context): List<JSONObject> = synchronized(lock) {
        val arr = JSONArray(prefs(c).getString("log", "[]"))
        (0 until arr.length()).map { arr.getJSONObject(it) }.reversed()
    }

    /** أقدم رسالة لسه على الموبايل (عشان البرنامج يعرف من إمتى فيه تأخير). */
    private fun oldestQueued(c: Context): Long = synchronized(lock) {
        val arr = JSONArray(prefs(c).getString("queue", "[]"))
        if (arr.length() == 0) 0L else (0 until arr.length()).minOf { arr.getJSONObject(it).optLong("ts", 0L) }
    }

    /** الرسالة دي اتبعتت للبرنامج قبل كده؟ (بنفس الـid، أو نفس المرسل والنص في حدود 10 دقايق) يرجّع حالتها أو "". */
    fun prevState(log: List<JSONObject>, id: String, from: String, body: String, ts: Long): String {
        val snip = body.take(90)
        val o = log.firstOrNull {
            it.optString("id") == id || (it.optString("from") == from && it.optString("snip") == snip && abs(it.optLong("ts") - ts) < 10 * 60 * 1000L)
        } ?: return ""
        return stateText(o)
    }

    fun stateText(o: JSONObject): String {
        val pc = o.optString("pc", "")
        return when {
            pc == "done" -> "✅ اتسجلت في البرنامج"
            pc == "linked" -> "🔗 اتربطت بعملية متسجلة يدوي"
            pc == "dup" -> "🔁 مكررة (اتسجلت قبل كده)"
            pc == "held" -> "👀 مستنية مراجعة المدير"
            pc == "rej" -> "🛑 المدير ماضافهاش"
            pc == "bad" -> "❓ البرنامج مافهمهاش"
            o.optString("st") == "sent" -> "📨 وصلت الكمبيوتر"
            o.optString("st") == "err" -> "⏳ لسه على الموبايل (محاولة " + o.optInt("tries") + "): " + o.optString("err")
            else -> "⏳ لسه على الموبايل"
        }
    }

    private fun post(c: Context, path: String, json: JSONObject, sig: String): Pair<Int, String> {
        val p = prefs(c)
        val url = URL("http://" + p.getString("host", "") + path)
        val conn = url.openConnection() as HttpURLConnection
        try {
            conn.requestMethod = "POST"
            conn.connectTimeout = 6000
            conn.readTimeout = 8000
            conn.doOutput = true
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            conn.setRequestProperty("X-Device", p.getString("device", ""))
            conn.setRequestProperty("X-Sig", sig)
            conn.outputStream.use { it.write(json.toString().toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader()?.use { it.readText() } ?: ""
            return Pair(code, text)
        } finally {
            conn.disconnect()
        }
    }

    /** يربط الجهاز بكود من 6 أرقام. يرجّع null لو نجح، أو رسالة الخطأ. */
    fun pair(c: Context, host: String, code: String, name: String): String? {
        return try {
            val p = prefs(c)
            p.edit().putString("host", host).apply()
            val (st, txt) = post(c, "/pair", JSONObject().put("code", code).put("name", name), "")
            if (st != 200) return if (st == 403) "الكود غلط أو منتهي. اعمل كود جديد من البرنامج" else "رد غير متوقع ($st)"
            val o = JSONObject(txt)
            p.edit().putString("device", o.getString("id")).putString("secret", o.getString("secret")).apply()
            null
        } catch (e: Exception) {
            "مقدرتش أوصل للكمبيوتر: " + (e.message ?: e.javaClass.simpleName)
        }
    }

    /** يبعت كل الطابور. يوقف عند أول فشل ويسيب الباقي للمحاولة الجاية. */
    fun flush(c: Context): String {
        val p = prefs(c)
        if (!paired(c)) return "غير مربوط"
        val secret = p.getString("secret", "").orEmpty()
        var sent = 0
        while (true) {
            val item: JSONObject = synchronized(lock) {
                val arr = JSONArray(p.getString("queue", "[]"))
                if (arr.length() == 0) null else arr.getJSONObject(0)
            } ?: break
            val id = item.getString("id")
            val from = item.getString("from")
            val body = item.getString("body")
            val ts = item.getLong("ts")
            val man = item.optBoolean("man", false)
            try {
                val payload = JSONObject().put("id", id).put("from", from).put("body", body).put("ts", ts)
                if (man) payload.put("man", 1)
                val (st, txt) = post(c, "/sms", payload, hmac(secret, "$id\n$from\n$ts\n$body" + (if (man) "\nman" else "")))
                if (st == 200) {
                    // لو البرنامج عارف الرسالة قبل كده (مكررة/اتسجلت) بيرجّع حالتها على طول
                    val known = try { JSONObject(txt).optString("s", "") } catch (e: Exception) { "" }
                    logUpdate(p, id) { it.put("st", "sent").put("err", "").put("at", System.currentTimeMillis()); if (known.isNotEmpty() && known != "q" && known != "none") it.put("pc", known) }
                    synchronized(lock) {
                        val arr = JSONArray(p.getString("queue", "[]"))
                        val out = JSONArray()
                        for (i in 0 until arr.length()) if (arr.getJSONObject(i).getString("id") != id) out.put(arr.get(i))
                        p.edit().putString("queue", out.toString()).apply()
                    }
                    sent++
                } else if (st == 401) {
                    logUpdate(p, id) { it.put("st", "err").put("tries", it.optInt("tries") + 1).put("err", "الجهاز مش معروف") }
                    return status(c, "الجهاز مش معروف للبرنامج. اربطه من جديد")
                } else {
                    logUpdate(p, id) { it.put("st", "err").put("tries", it.optInt("tries") + 1).put("err", "خطأ $st") }
                    scheduleNetRetry(c)
                    return status(c, "خطأ من البرنامج ($st)")
                }
            } catch (e: Exception) {
                logUpdate(p, id) { it.put("st", "err").put("tries", it.optInt("tries") + 1).put("err", "الكمبيوتر مش متاح") }
                scheduleNetRetry(c)
                return status(c, "الكمبيوتر مش متاح (هيعيد المحاولة أول ما الشبكة ترجع)")
            }
        }
        return status(c, if (sent > 0) "تم إرسال $sent رسالة" else "تمام — مفيش رسائل منتظرة")
    }

    /** نبضة اتصال + عدد الرسايل اللي لسه على الموبايل (موقّعة) عشان البرنامج يعرف إن فيه حاجة ماوصلتش. */
    fun ping(c: Context): Boolean {
        return try {
            if (!paired(c)) return false
            val ts = System.currentTimeMillis()
            val q = queueSize(c)
            val old = oldestQueued(c)
            post(c, "/ping", JSONObject().put("ts", ts).put("q", q).put("old", old), hmac(prefs(c).getString("secret", "").orEmpty(), "ping\n$ts\n$q\n$old")).first == 200
        } catch (e: Exception) { false }
    }

    /** يسأل البرنامج عن حالة الرسايل اللي وصلته (اتسجلت؟ مكررة؟ مستنية المدير؟). */
    fun fetchStatus(c: Context) {
        try {
            if (!paired(c)) return
            val p = prefs(c)
            val ids = log(c).filter { it.optString("st") == "sent" && it.optString("pc") !in FINAL }.take(200).map { it.getString("id") }
            if (ids.isEmpty()) return
            val ts = System.currentTimeMillis()
            val (st, txt) = post(c, "/status", JSONObject().put("ts", ts).put("ids", JSONArray(ids)), hmac(p.getString("secret", "").orEmpty(), "status\n$ts\n" + ids.joinToString(",")))
            if (st != 200) return
            val m = JSONObject(txt).optJSONObject("st") ?: return
            synchronized(lock) {
                val arr = JSONArray(p.getString("log", "[]"))
                for (i in 0 until arr.length()) { val o = arr.getJSONObject(i); val s = m.optString(o.getString("id"), ""); if (s.isNotEmpty() && s != "none") o.put("pc", s) }
                p.edit().putString("log", arr.toString()).apply()
            }
        } catch (e: Exception) { /* المرة الجاية */ }
    }

    /** زرار المزامنة: ابعت المتأخر + بلّغ البرنامج بالعدد + هات حالة كل رسالة. */
    fun syncNow(c: Context): String {
        val r = flush(c)
        val pinged = ping(c)
        fetchStatus(c)
        val q = queueSize(c)
        return if (q == 0 && pinged) "تمت المزامنة ✔ كل الرسايل وصلت الكمبيوتر" else if (q > 0) "$r — لسه $q رسالة على الموبايل" else r
    }

    private fun status(c: Context, s: String): String {
        prefs(c).edit().putString("status", s).putLong("statusAt", System.currentTimeMillis()).apply()
        return s
    }

    /** إعادة محاولة مرة واحدة أول ما يبقى فيه شبكة (بتتكرر بتأخير متزايد لحد ما الطابور يفضى). */
    fun scheduleNetRetry(c: Context) {
        val js = c.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
        if (js.allPendingJobs.any { it.id == 2 }) return
        val job = JobInfo.Builder(2, ComponentName(c, RetryJob::class.java))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setMinimumLatency(30 * 1000L)
            .setBackoffCriteria(30 * 1000L, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
            .setPersisted(true)
            .build()
        js.schedule(job)
    }

    fun scheduleRetry(c: Context) {
        val js = c.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
        val job = JobInfo.Builder(1, ComponentName(c, RetryJob::class.java))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPeriodic(15 * 60 * 1000L)
            .setPersisted(true)
            .build()
        js.schedule(job)
    }
}
