package com.amryousri.cashtechsms

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.provider.Telephony
import android.view.View
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import java.text.DateFormat
import java.util.Date

/**
 * استرجاع رسايل فاتت (1.2.0): بيقرا صندوق الوارد في الموبايل لفترة تختارها، تفلتر بالمرسل،
 * تختار الرسايل وتبعتها يدوي. كل رسالة بتتبعت موقّعة ومعلّمة «مسترجعة يدوي»، والبرنامج بيمنع المكرر
 * وبيحطها في مراجعة المدير (نفس طابور الرسايل المتأخرة من 1.3.9).
 */
class RecoverActivity : Activity() {
    private class Msg(val id: String, val from: String, val body: String, val ts: Long, val prev: String)

    private val periods = listOf("آخر ساعة" to 1L, "آخر 6 ساعات" to 6L, "آخر 24 ساعة" to 24L, "آخر 3 أيام" to 72L, "آخر أسبوع" to 168L)
    private lateinit var permBtn: Button
    private lateinit var period: Spinner
    private lateinit var sender: Spinner
    private lateinit var onlyWallet: CheckBox
    private lateinit var hideSent: CheckBox
    private lateinit var summary: TextView
    private lateinit var list: LinearLayout
    private lateinit var sendBtn: Button
    private var all: List<Msg> = emptyList()
    private var senders: List<String> = emptyList()
    private val checked = HashSet<String>()
    private var ready = false

    private fun label(t: String) = TextView(this).apply { text = t; textSize = 13f; setTextColor(Color.DKGRAY); setPadding(0, 18, 0, 4) }
    private fun btn(t: String, f: () -> Unit) = Button(this).apply { text = t; setOnClickListener { f() } }
    private fun spinner(items: List<String>) = Spinner(this).apply {
        adapter = ArrayAdapter(this@RecoverActivity, android.R.layout.simple_spinner_dropdown_item, items)
    }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(36, 36, 36, 36); layoutDirection = View.LAYOUT_DIRECTION_RTL }
        root.addView(TextView(this).apply { text = "استرجاع رسايل فاتت"; textSize = 20f; setTextColor(Color.BLACK) })
        root.addView(TextView(this).apply {
            text = "لو رسالة ماوصلتش للبرنامج (الموبايل كان مقفول، أو التطبيق اتقفل، أو ماكانش مربوط)، هاتها من صندوق رسائل الموبايل وابعتها. " +
                "البرنامج بيمنع المكرر، وأي رسالة مسترجعة بتستنى مراجعة المدير قبل ما تتضاف."
            textSize = 13f
        })
        permBtn = btn("طلب إذن قراءة الرسائل") { askRead() }
        root.addView(permBtn)

        root.addView(label("الفترة"))
        period = spinner(periods.map { it.first }); period.setSelection(2); root.addView(period)
        root.addView(label("المرسل"))
        sender = spinner(listOf("كل المرسلين")); root.addView(sender)
        onlyWallet = CheckBox(this).apply { text = "رسايل المحافظ والبنوك بس (حسب فلتر الرسائل)"; isChecked = true }; root.addView(onlyWallet)
        hideSent = CheckBox(this).apply { text = "اخفي اللي اتبعت للبرنامج قبل كده"; isChecked = true }; root.addView(hideSent)

        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        val lp = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        row.addView(btn("تحديد الكل") { selectAll(true) }, lp)
        row.addView(btn("إلغاء التحديد") { selectAll(false) }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        root.addView(row)
        summary = TextView(this).apply { textSize = 14f; setTextColor(Color.BLACK); setPadding(0, 12, 0, 6) }
        root.addView(summary)
        sendBtn = btn("📤 ابعت المحدد للبرنامج") { sendSelected() }
        root.addView(sendBtn)
        list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(list)
        setContentView(ScrollView(this).apply { addView(root) })

        period.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) { if (ready) load() }
            override fun onNothingSelected(p: AdapterView<*>?) {}
        }
        sender.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) { if (ready) render() }
            override fun onNothingSelected(p: AdapterView<*>?) {}
        }
        onlyWallet.setOnCheckedChangeListener { _, _ -> render() }
        hideSent.setOnCheckedChangeListener { _, _ -> render() }
        ready = true
        load()
    }

    private fun canRead() = Build.VERSION.SDK_INT < 23 || checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED

    private fun askRead() {
        if (Build.VERSION.SDK_INT >= 23) requestPermissions(arrayOf(Manifest.permission.READ_SMS), 8)
    }

    override fun onRequestPermissionsResult(r: Int, p: Array<out String>, g: IntArray) {
        super.onRequestPermissionsResult(r, p, g)
        load()
    }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()

    /** يقرا صندوق الوارد للفترة المختارة (آخر 500 رسالة بحد أقصى) في خلفية. */
    private fun load() {
        val ok = canRead()
        permBtn.visibility = if (ok) View.GONE else View.VISIBLE
        if (!ok) { all = emptyList(); fillSenders(); render(); summary.text = "محتاج إذن قراءة الرسائل عشان أقدر أجيب اللي فات"; return }
        summary.text = "بادوّر…"
        val hours = periods[period.selectedItemPosition.coerceIn(0, periods.size - 1)].second
        Thread {
            val r = try { query(hours) } catch (e: Exception) { null }
            runOnUiThread {
                all = r ?: emptyList()
                checked.retainAll(all.map { it.id }.toSet())
                fillSenders(); render()
                if (r == null) summary.text = "مقدرتش أقرا الرسائل"
            }
        }.start()
    }

    private fun query(hours: Long): List<Msg> {
        val since = System.currentTimeMillis() - hours * 3600_000L
        val log = Sync.log(this)
        val out = ArrayList<Msg>()
        val cols = arrayOf("address", "body", "date", "date_sent")
        contentResolver.query(Telephony.Sms.Inbox.CONTENT_URI, cols, "date >= ?", arrayOf(since.toString()), "date DESC")?.use { c ->
            val iA = c.getColumnIndex("address")
            val iB = c.getColumnIndex("body")
            val iD = c.getColumnIndex("date")
            val iS = c.getColumnIndex("date_sent")
            while (c.moveToNext() && out.size < 500) {
                val from = (if (iA >= 0) c.getString(iA) else null) ?: "?"
                val body = (if (iB >= 0) c.getString(iB) else null) ?: ""
                if (body.isEmpty()) continue
                val date = if (iD >= 0) c.getLong(iD) else 0L
                val sent = if (iS >= 0) c.getLong(iS) else 0L
                // نفس طريقة SmsReceiver (وقت الشبكة) عشان نفس الرسالة تاخد نفس الـid لو اتبعتت قبل كده
                val ts = if (sent > 0) sent else date
                val id = Sync.sha("$from|$ts|$body").substring(0, 24)
                out.add(Msg(id, from, body, ts, Sync.prevState(log, id, from, body, ts)))
            }
        }
        return out
    }

    private fun fillSenders() {
        val old = selectedSender()
        val counts = all.groupingBy { it.from }.eachCount().entries.sortedByDescending { it.value }
        senders = counts.map { it.key }
        val items = listOf("كل المرسلين (" + all.size + ")") + counts.map { it.key + " (" + it.value + ")" }
        val ready0 = ready
        ready = false
        sender.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, items)
        val i = if (old == null) -1 else senders.indexOf(old)
        sender.setSelection(if (i >= 0) i + 1 else 0)
        ready = ready0
    }

    private fun selectedSender(): String? {
        val pos = sender.selectedItemPosition
        return if (pos <= 0 || pos > senders.size) null else senders[pos - 1]
    }

    private fun visible(): List<Msg> {
        val s = selectedSender()
        return all.filter {
            (s == null || it.from == s) &&
                (!onlyWallet.isChecked || Sync.matches(this, it.from, it.body)) &&
                (!hideSent.isChecked || it.prev.isEmpty())
        }
    }

    private fun render() {
        list.removeAllViews()
        val v = visible()
        val tf = DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT)
        for (m in v) {
            val cb = CheckBox(this).apply {
                text = tf.format(Date(m.ts)) + " · " + m.from + "\n" + m.body.take(160) + (if (m.prev.isNotEmpty()) "\nاتبعتت قبل كده: " + m.prev else "")
                textSize = 13f
                setPadding(0, 10, 0, 10)
                isChecked = checked.contains(m.id)
                setOnCheckedChangeListener { _, on -> if (on) checked.add(m.id) else checked.remove(m.id); updateSummary() }
            }
            list.addView(cb)
        }
        if (v.isEmpty() && canRead()) list.addView(TextView(this).apply { text = "مفيش رسايل بالفلتر ده"; textSize = 13f; setPadding(0, 12, 0, 0) })
        updateSummary()
    }

    private fun updateSummary() {
        if (!canRead()) return
        val v = visible()
        val hidden = if (hideSent.isChecked) all.count { it.prev.isNotEmpty() } else 0
        val n = all.count { checked.contains(it.id) }
        summary.text = "ظاهر " + v.size + " رسالة" + (if (hidden > 0) " · مخفي $hidden اتبعتوا قبل كده" else "") + " · محدد " + n
        sendBtn.text = "📤 ابعت المحدد للبرنامج ($n)"
        sendBtn.isEnabled = n > 0
    }

    private fun selectAll(on: Boolean) {
        if (on) visible().forEach { checked.add(it.id) } else checked.clear()
        render()
    }

    private fun sendSelected() {
        if (!Sync.paired(this)) return toast("اربط التطبيق بالبرنامج الأول")
        val pick = all.filter { checked.contains(it.id) }.sortedBy { it.ts }
        if (pick.isEmpty()) return toast("اختار رسالة واحدة على الأقل")
        pick.forEach { Sync.enqueue(this, it.id, it.from, it.body, it.ts, true) }
        checked.clear()
        sendBtn.isEnabled = false
        summary.text = "بابعت " + pick.size + " رسالة…"
        val app = applicationContext
        Thread {
            val r = Sync.syncNow(app)
            Sync.scheduleRetry(app)
            runOnUiThread { toast(r + "\nالرسايل المسترجعة بتستنى مراجعة المدير على الكمبيوتر"); load() }
        }.start()
    }
}
