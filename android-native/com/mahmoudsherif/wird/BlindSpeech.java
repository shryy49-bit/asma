package com.mahmoudsherif.wird;

import android.content.Context;
import android.speech.tts.TextToSpeech;
import android.view.accessibility.AccessibilityManager;
import java.util.Locale;

/** نطق عربي لوضع الكفيف (من غير TalkBack) + معرفة هل قارئ الشاشة شغال. */
public class BlindSpeech {
  private static TextToSpeech tts;
  private static boolean ready = false;
  private static String pending = null;

  /** true لو TalkBack (أو أي قارئ شاشة بالاستكشاف باللمس) شغال */
  static boolean screenReaderOn(Context c) {
    try {
      AccessibilityManager am = (AccessibilityManager) c.getSystemService(Context.ACCESSIBILITY_SERVICE);
      return am != null && am.isEnabled() && am.isTouchExplorationEnabled();
    } catch (Exception e) { return false; }
  }

  static synchronized void speak(Context ctx, final String text) {
    if (text == null || text.trim().isEmpty()) return;
    if (tts == null) {
      pending = text;
      final Context app = ctx.getApplicationContext();
      tts = new TextToSpeech(app, new TextToSpeech.OnInitListener() {
        @Override public void onInit(int status) {
          synchronized (BlindSpeech.class) {
            if (status != TextToSpeech.SUCCESS) { tts = null; return; }
            try { tts.setLanguage(new Locale("ar")); } catch (Exception ignored) {}
            ready = true;
            if (pending != null) { tts.speak(pending, TextToSpeech.QUEUE_FLUSH, null, "blind"); pending = null; }
          }
        }
      });
      return;
    }
    if (ready) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "blind"); else pending = text;
  }

  static synchronized void stop() { try { if (tts != null) tts.stop(); } catch (Exception ignored) {} pending = null; }
}
