package expo.modules.paymentcapture

import android.app.Notification
import android.content.res.Resources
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

    CaptureStore.enqueue(this, posted.packageName, title, text, posted.postTime, text == redactedText())
    CaptureStore.onCaptured?.invoke()
  }

  // Android 15 부터 시스템이 민감하다고 본 알림은 제목과 본문이 이 문구로 바뀌어 온다.
  private fun redactedText(): String? {
    val system = Resources.getSystem()
    val id = system.getIdentifier("redacted_notification_message", "string", "android")

    return if (id == 0) null else system.getString(id)
  }
}
