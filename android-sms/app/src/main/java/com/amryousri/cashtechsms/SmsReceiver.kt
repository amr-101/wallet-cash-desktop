package com.amryousri.cashtechsms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

/** يستقبل أي SMS جديدة، يفلتر اللي تخص المحافظ/إنستا باي، ويبعتها لبرنامج الكمبيوتر. */
class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        if (parts.isEmpty()) return
        // الرسالة الطويلة بتيجي على أجزاء: نجمعها حسب المرسل
        val byFrom = LinkedHashMap<String, StringBuilder>()
        var ts = System.currentTimeMillis()
        for (m in parts) {
            val f = m.originatingAddress ?: "?"
            byFrom.getOrPut(f) { StringBuilder() }.append(m.messageBody ?: "")
            ts = m.timestampMillis
        }
        var any = false
        for ((from, sb) in byFrom) {
            val body = sb.toString()
            if (Sync.matches(context, from, body)) {
                val id = Sync.sha("$from|$ts|$body").substring(0, 24)
                Sync.enqueue(context, id, from, body, ts)
                any = true
            }
        }
        if (!any) return
        val pr = goAsync()
        val app = context.applicationContext
        Thread {
            try {
                Sync.flush(app)
                Sync.scheduleRetry(app)
            } finally {
                pr.finish()
            }
        }.start()
    }
}
