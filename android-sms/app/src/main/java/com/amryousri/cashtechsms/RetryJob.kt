package com.amryousri.cashtechsms

import android.app.job.JobParameters
import android.app.job.JobService

/** مهمة دورية (كل ~15 دقيقة): تعيد إرسال أي رسائل متأخرة وتبعت نبضة اتصال للبرنامج. */
class RetryJob : JobService() {
    override fun onStartJob(params: JobParameters?): Boolean {
        Thread {
            try {
                Sync.flush(applicationContext)
                Sync.ping(applicationContext)
            } finally {
                jobFinished(params, false)
            }
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters?): Boolean = true
}
