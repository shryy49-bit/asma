package com.mahmoudsherif.wird;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.PowerManager;

/** V110: صوت «يا عباد الله» قبل الأذان — بيتشغّل مباشرة بـ MediaPlayer (صوت الوسائط، ولو صفر يستخدم صوت الإشعارات) بدل ما نعتمد على صوت قناة الإشعارات. */
final class PreAdhanSound {
  private static MediaPlayer player;
  private PreAdhanSound() {}

  static synchronized void play(Context c) {
    final Context app = c.getApplicationContext();
    stop();
    try {
      int res = app.getResources().getIdentifier("preadhan_alert", "raw", app.getPackageName());
      if (res == 0) return;
      AssetFileDescriptor afd = app.getResources().openRawResourceFd(res);
      if (afd == null) return;
      AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
      int usage = AudioAttributes.USAGE_MEDIA, ctype = AudioAttributes.CONTENT_TYPE_MUSIC;
      if (am != null && am.getStreamVolume(AudioManager.STREAM_MUSIC) == 0 && am.getStreamVolume(AudioManager.STREAM_NOTIFICATION) > 0) {
        usage = AudioAttributes.USAGE_NOTIFICATION_EVENT; ctype = AudioAttributes.CONTENT_TYPE_SONIFICATION;
      }
      MediaPlayer mp = new MediaPlayer();
      mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(usage).setContentType(ctype).build());
      try { mp.setWakeMode(app, PowerManager.PARTIAL_WAKE_LOCK); } catch (Exception ignored) {}
      mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
      afd.close();
      mp.setVolume(1f, 1f);
      mp.setOnPreparedListener(new MediaPlayer.OnPreparedListener() {
        @Override public void onPrepared(MediaPlayer x) { try { x.start(); } catch (Exception e) { release(x); } }
      });
      mp.setOnCompletionListener(new MediaPlayer.OnCompletionListener() { @Override public void onCompletion(MediaPlayer x) { release(x); } });
      mp.setOnErrorListener(new MediaPlayer.OnErrorListener() { @Override public boolean onError(MediaPlayer x, int w, int e) { release(x); return true; } });
      player = mp;
      mp.prepareAsync();
    } catch (Exception ignored) {}
  }

  static synchronized void stop() { if (player != null) release(player); }

  private static synchronized void release(MediaPlayer mp) {
    try { mp.stop(); } catch (Exception ignored) {}
    try { mp.release(); } catch (Exception ignored) {}
    if (player == mp) player = null;
  }
}
