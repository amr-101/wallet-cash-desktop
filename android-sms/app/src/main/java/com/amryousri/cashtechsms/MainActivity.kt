package com.amryousri.cashtechsms

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.text.DateFormat
import java.util.Date

/** شاشة واحدة: ربط بالكود، إذن الرسائل، فلتر الرسائل، حالة الإرسال، ورسالة تجريبية. */
class MainActivity : Activity() {
    private lateinit var status: TextView
    private lateinit var host: EditText
    private lateinit var code: EditText
    private lateinit var keywords: EditText
    private lateinit var senders: EditText
    private lateinit var all: CheckBox
    private lateinit var logView: TextView

    private fun label(t: String) = TextView(this).apply { text = t; textSize = 13f; setTextColor(Color.DKGRAY); setPadding(0, 18, 0, 4) }
    private fun field(hint: String, value: String = "") = EditText(this).apply { this.hint = hint; setText(value); setSingleLine(true) }
    private fun btn(t: String, f: () -> Unit) = Button(this).apply { text = t; setOnClickListener { f() } }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val p = Sync.prefs(this)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(36, 36, 36, 36); layoutDirection = View.LAYOUT_DIRECTION_RTL }
        root.addView(TextView(this).apply { text = "Cash Tech SMS"; textSize = 22f; setTextColor(Color.BLACK); gravity = Gravity.START })
        root.addView(TextView(this).apply { text = "بيبعت رسائل المحافظ وإنستا باي لبرنامج Cash Tech على الكمبيوتر (نفس شبكة الواي فاي). مبيبعتش أي حاجة للإنترنت."; textSize = 13f })
        status = TextView(this).apply { textSize = 14f; setPadding(0, 18, 0, 6) }
        root.addView(status)
        root.addView(label("1) إذن استقبال الرسائل"))
        root.addView(btn("طلب إذن الرسائل") { requestSms() })
        root.addView(label("2) عنوان الكمبيوتر (يظهر في البرنامج ← الإعدادات ← ربط تطبيق SMS) — مثال 192.168.1.5:8765"))
        host = field("192.168.1.5:8765", p.getString("host", "").orEmpty()); root.addView(host)
        root.addView(label("كود الربط (6 أرقام)"))
        code = field("123456"); code.inputType = android.text.InputType.TYPE_CLASS_NUMBER; root.addView(code)
        root.addView(btn("ربط") { doPair() })
        root.addView(label("3) فلتر الرسائل"))
        all = CheckBox(this).apply { text = "ابعت كل الرسائل (مش مُفضّل)"; isChecked = p.getBoolean("all", false) }; root.addView(all)
        senders = field("أسماء المرسلين (اختياري) مفصولة بفاصلة", p.getString("senders", "").orEmpty()); root.addView(senders)
        keywords = field("كلمات مفتاحية", p.getString("keywords", Sync.DEFAULT_KEYWORDS).orEmpty()); root.addView(keywords)
        root.addView(btn("حفظ الفلتر") { saveFilter() })
        root.addView(label("4) اختبار"))
        root.addView(btn("إرسال رسالة تجريبية الآن") { sendTest() })
        root.addView(btn("🔄 مزامنة الآن (ابعت المتأخر وهات حالة كل رسالة)") { retry() })
        root.addView(label("رسالة ماوصلتش للبرنامج؟ هاتها من صندوق رسائل الموبايل، فلترها بالمرسل، واختار اللي تبعته"))
        root.addView(btn("📥 استرجاع رسايل فاتت") { startActivity(Intent(this, RecoverActivity::class.java)) })
        root.addView(label("5) آخر الرسائل وحالتها"))
        logView = TextView(this).apply { textSize = 13f; setTextColor(Color.BLACK) }
        root.addView(logView)
        setContentView(ScrollView(this).apply { addView(root) })
        refresh()
    }

    override fun onResume() { super.onResume(); refresh() }

    private fun hasSms() = Build.VERSION.SDK_INT < 23 || checkSelfPermission(Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED

    private fun requestSms() {
        // READ_SMS (1.2.0) لاسترجاع الرسايل اللي فاتت من صندوق الوارد
        if (Build.VERSION.SDK_INT >= 23) requestPermissions(arrayOf(Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS), 7)
    }

    override fun onRequestPermissionsResult(r: Int, p: Array<out String>, g: IntArray) { super.onRequestPermissionsResult(r, p, g); refresh() }

    private fun refresh() {
        val p = Sync.prefs(this)
        val at = p.getLong("statusAt", 0L)
        status.text = "إذن الرسائل: " + (if (hasSms()) "✔ ممنوح" else "✘ غير ممنوح") +
            "\nالربط: " + (if (Sync.paired(this)) "✔ مربوط" else "✘ غير مربوط") +
            "\nلسه على الموبايل (ماوصلتش الكمبيوتر): " + Sync.queueSize(this) +
            "\nآخر حالة: " + p.getString("status", "—") + (if (at > 0) " (" + DateFormat.getTimeInstance().format(Date(at)) + ")" else "")
        val tf = DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT)
        val l = Sync.log(this).take(40)
        logView.text = if (l.isEmpty()) "مفيش رسائل لسه" else l.joinToString("\n\n") {
            (if (it.optBoolean("man")) "📥 " else "") + tf.format(Date(it.optLong("ts"))) + " · " + it.optString("from") + "\n" + it.optString("snip") + "\n" + Sync.stateText(it)
        }
    }

    private fun toast(s: String) = runOnUiThread { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); refresh() }

    private fun doPair() {
        val h = host.text.toString().trim()
        val c = code.text.toString().trim()
        if (!Regex("^[A-Za-z0-9.\\-]+:\\d{2,5}$").matches(h)) return toast("اكتب العنوان بالشكل 192.168.1.5:8765")
        if (!Regex("^\\d{6}$").matches(c)) return toast("الكود 6 أرقام")
        Thread {
            val err = Sync.pair(this, h, c, Build.MODEL ?: "Android")
            if (err == null) { Sync.scheduleRetry(this); Sync.ping(this); toast("تم الربط ✔") } else toast(err)
        }.start()
    }

    private fun saveFilter() {
        Sync.prefs(this).edit().putBoolean("all", all.isChecked).putString("senders", senders.text.toString()).putString("keywords", keywords.text.toString()).apply()
        toast("اتحفظ الفلتر")
    }

    private fun sendTest() {
        if (!Sync.paired(this)) return toast("اربط الأول")
        val ts = System.currentTimeMillis()
        Sync.enqueue(this, "test-" + ts, "TEST", "رسالة اختبار من تطبيق Cash Tech SMS", ts)
        retry()
    }

    private fun retry() {
        Thread { val s = Sync.syncNow(this); toast(s) }.start()
    }
}
