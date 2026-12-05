package expo.modules.paymentcapture

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PaymentCaptureModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("PaymentCapture")

    Events("onCaptured")

    OnCreate {
      CaptureStore.onCaptured = { sendEvent("onCaptured", emptyMap<String, Any>()) }
    }

    OnDestroy {
      CaptureStore.onCaptured = null
    }

    Function("isAccessGranted") {
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners").orEmpty()
      val mine = ComponentName(context, PaymentNotificationListener::class.java)

      enabled.split(":").any { ComponentName.unflattenFromString(it) == mine }
    }

    Function("openAccessSettings") {
      context.startActivity(
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    Function("setEnabled") { on: Boolean ->
      CaptureStore.setEnabled(context, on)
    }

    Function("setAllowedPackages") { packages: List<String> ->
      CaptureStore.setAllowed(context, packages)
    }

    Function("drainQueue") {
      CaptureStore.drain(context)
    }
  }
}
