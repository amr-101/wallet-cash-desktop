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

    fun enqueue(c: Context, id: String, from: String, body: String, ts: Long) {
        synchronized(lock) {
            val p = prefs(c)
            val arr = JSONArray(p.getString("queue", "[]"))
            for (i in 0 until arr.length()) if (arr.getJSONObject(i).getString("id") == id) return
            arr.put(JSONObject().put("id", id).put("from", from).put("body", body).put("ts", ts))
            // سقف احتياطي: آخر 500 رسالة
            val out = JSONArray()
            val start = maxOf(0, arr.length() - 500)
            for (i in start until arr.length()) out.put(arr.get(i))
            p.edit().putString("queue", out.toString()).apply()
        }
    }

    fun queueSize(c: Context): Int = synchronized(lock) { JSONArray(prefs(c).getString("queue", "[]")).length() }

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
            try {
                val (st, _) = post(c, "/sms", JSONObject().put("id", id).put("from", from).put("body", body).put("ts", ts),
                    hmac(secret, "$id\n$from\n$ts\n$body"))
                if (st == 200) {
                    synchronized(lock) {
                        val arr = JSONArray(p.getString("queue", "[]"))
                        val out = JSONArray()
                        for (i in 0 until arr.length()) if (arr.getJSONObject(i).getString("id") != id) out.put(arr.get(i))
                        p.edit().putString("queue", out.toString()).apply()
                    }
                    sent++
                } else if (st == 401) {
                    return status(c, "الجهاز مش معروف للبرنامج. اربطه من جديد")
                } else {
                    return status(c, "خطأ من البرنامج ($st)")
                }
            } catch (e: Exception) {
                return status(c, "الكمبيوتر مش متاح (هيعيد المحاولة تلقائيًا)")
            }
        }
        return status(c, if (sent > 0) "تم إرسال $sent رسالة" else "تمام — مفيش رسائل منتظرة")
    }

    fun ping(c: Context) {
        try {
            if (!paired(c)) return
            val ts = System.currentTimeMillis()
            post(c, "/ping", JSONObject().put("ts", ts), hmac(prefs(c).getString("secret", "").orEmpty(), "ping\n$ts"))
        } catch (e: Exception) { /* مش مشكلة */ }
    }

    private fun status(c: Context, s: String): String {
        prefs(c).edit().putString("status", s).putLong("statusAt", System.currentTimeMillis()).apply()
        return s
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
