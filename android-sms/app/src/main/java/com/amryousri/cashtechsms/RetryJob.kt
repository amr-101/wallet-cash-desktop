package com.amryousri.cashtechsms

import android.app.job.JobParameters
import android.app.job.JobService

/** id 1: مهمة دورية (كل ~15 دقيقة). id 2: مرة واحدة أول ما الشبكة ترجع بعد فشل، وبتتعاد بتأخير متزايد لحد ما الطابور يفضى. */
class RetryJob : JobService() {
    override fun onStartJob(params: JobParameters?): Boolean {
        Thread {
            var again = false
            try {
                Sync.flush(applicationContext)
                Sync.ping(applicationContext)
                Sync.fetchStatus(applicationContext)
                again = params?.jobId == 2 && Sync.queueSize(applicationContext) > 0
            } finally {
                jobFinished(params, again)
            }
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters?): Boolean = true
}
