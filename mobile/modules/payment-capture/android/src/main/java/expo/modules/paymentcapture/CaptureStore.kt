package expo.modules.paymentcapture

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/**
 * 리스너와 JS 가 같이 쓰는 저장소. 앱이 꺼져 있어도 리스너는 살아 있으므로
 * 읽은 알림은 여기에 쌓였다가 앱이 열릴 때 넘어간다.
 */
internal object CaptureStore {
  private const val FILE = "payment_capture"
  private const val ENABLED = "enabled"
  private const val ALLOWED = "allowed"
  private const val QUEUE = "queue"
  private const val LIMIT = 200

  @Volatile
  var onCaptured: (() -> Unit)? = null

  private fun prefs(context: Context): SharedPreferences =
    context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun isEnabled(context: Context): Boolean = prefs(context).getBoolean(ENABLED, false)

  @Synchronized
  fun setEnabled(context: Context, on: Boolean) {
    val editor = prefs(context).edit().putBoolean(ENABLED, on)
    // 껐을 때 쌓인 것을 남겨 두면 다시 켠 순간 예전 알림이 한꺼번에 들어온다.
    if (!on) editor.remove(QUEUE)
    editor.apply()
  }

  fun isAllowed(context: Context, packageName: String): Boolean =
    prefs(context).getStringSet(ALLOWED, emptySet())?.contains(packageName) == true

  fun setAllowed(context: Context, packages: List<String>) {
    prefs(context).edit().putStringSet(ALLOWED, packages.toSet()).apply()
  }

  @Synchronized
  fun enqueue(context: Context, packageName: String, title: String, text: String, postedAt: Long, redacted: Boolean) {
    val queue = JSONArray(prefs(context).getString(QUEUE, "[]"))

    for (i in 0 until queue.length()) {
      val item = queue.getJSONObject(i)
      // 같은 알림은 갱신될 때마다 다시 올라온다.
      if (item.getString("packageName") == packageName && item.getString("text") == text && item.getLong("postedAt") == postedAt) return
    }

    queue.put(
      JSONObject()
        .put("packageName", packageName)
        .put("title", title)
        .put("text", text)
        .put("postedAt", postedAt)
        .put("redacted", redacted)
    )

    val trimmed = JSONArray()
    for (i in maxOf(0, queue.length() - LIMIT) until queue.length()) trimmed.put(queue.get(i))

    prefs(context).edit().putString(QUEUE, trimmed.toString()).apply()
  }

  @Synchronized
  fun drain(context: Context): List<Map<String, Any>> {
    val queue = JSONArray(prefs(context).getString(QUEUE, "[]"))
    prefs(context).edit().remove(QUEUE).apply()

    return (0 until queue.length()).map { i ->
      val item = queue.getJSONObject(i)

      mapOf(
        "packageName" to item.getString("packageName"),
        "title" to item.getString("title"),
        "text" to item.getString("text"),
        "postedAt" to item.getLong("postedAt").toDouble(),
        "redacted" to item.optBoolean("redacted")
      )
    }
  }
}
