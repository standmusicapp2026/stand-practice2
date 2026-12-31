package app.stand.android

import android.app.Activity
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability

// A new version on Google Play: when Stand opens, Google Play's own window says so and offers
// "Update" (no searching in the Play Store). It downloads while Stand is used, and is put in place
// the next time Stand goes to the background — never in the middle of playing. Asked about at most
// once a day; installed only from Google Play (a copy put on by hand is left alone).
class StandUpdate(private val act: Activity) {
    private val mgr by lazy { AppUpdateManagerFactory.create(act) }
    private var ready = false
    private val listener = InstallStateUpdatedListener { st -> if (st.installStatus() == InstallStatus.DOWNLOADED) ready = true }

    fun check() {
        try {
            val prefs = act.getSharedPreferences("stand", 0)
            mgr.appUpdateInfo.addOnSuccessListener { info ->
                if (info.installStatus() == InstallStatus.DOWNLOADED) { ready = true; return@addOnSuccessListener }
                val today = System.currentTimeMillis() / 86_400_000L
                if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE || prefs.getLong("updAsked", -1) == today) return@addOnSuccessListener
                if (!info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)) return@addOnSuccessListener
                prefs.edit().putLong("updAsked", today).apply()
                mgr.registerListener(listener)
                try { mgr.startUpdateFlowForResult(info, act, AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build(), 7401) } catch (_: Exception) {}
            }
        } catch (_: Throwable) {}
    }
    // Stand went to the background: a new version downloaded is put in place now
    fun background() { if (ready) try { mgr.completeUpdate() } catch (_: Throwable) {} }
    fun stop() { try { mgr.unregisterListener(listener) } catch (_: Throwable) {} }
}
