package expo.modules.paymentcapture

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class PaymentNotificationListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    val posted = sbn ?: return

    // 허용 목록 밖의 알림은 내용을 꺼내 보지도 않는다.
    if (!CaptureStore.isEnabled(this)) return
    if (!CaptureStore.isAllowed(this, posted.packageName)) return
    if (posted.isOngoing) return

    val notification = posted.notification ?: return
    if (notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return

    val extras = notification.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))
      ?.toString()
      .orEmpty()

    if (text.isBlank()) return

    CaptureStore.enqueue(this, posted.packageName, title, text, posted.postTime)
    CaptureStore.onCaptured?.invoke()
  }
}
