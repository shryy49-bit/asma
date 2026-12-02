package com.mahmoudsherif.wird;
import android.content.Context;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** V71: فقاعة «اللهم صل على محمد وعلى آل محمد» بتظهر تحت الشاشة مع صوت الصلاة على النبي عند فتح الهاتف وبتختفي لوحدها. */
public class SalawatPill {
  static final Handler H = new Handler(Looper.getMainLooper());
  static View cur; static Runnable curDismiss;
  static final String TEXT = "اللهم صل على محمد وعلى آل محمد";

  static int dp(Context c, float v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics()); }

  static void show(final Context c0) {
    final Context c = c0.getApplicationContext();
    if (!FloatDhikr.canOverlay(c)) return;
    H.post(new Runnable() { public void run() { try { showNow(c); } catch (Exception ignored) {} } });
  }

  static void showNow(final Context c) {
    final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
    removeNow(wm);
    DisplayMetrics dm = c.getResources().getDisplayMetrics();
    int res = c.getResources().getIdentifier("salawat_banner", "drawable", c.getPackageName());
    View view;
    int w;
    if (res != 0) {
      ImageView iv = new ImageView(c);
      iv.setImageResource(res); iv.setAdjustViewBounds(true); iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
      view = iv; w = (int) (dm.widthPixels * 0.94f);
    } else {   // احتياطي لو الصورة مش متضمّنة
      TextView t = new TextView(c);
      t.setText(TEXT); t.setTextColor(0xFFFFFFFF); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16); t.setGravity(Gravity.CENTER);
      GradientDrawable bg = new GradientDrawable(); bg.setColor(0xF2303030); bg.setCornerRadius(dp(c, 28));
      t.setBackground(bg); t.setPadding(dp(c, 20), dp(c, 12), dp(c, 20), dp(c, 12));
      view = t; w = ViewGroup.LayoutParams.WRAP_CONTENT;
    }
    int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
    WindowManager.LayoutParams wp = new WindowManager.LayoutParams(w, ViewGroup.LayoutParams.WRAP_CONTENT, type,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
    wp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
    wp.y = (int) (dm.heightPixels * 0.14f);   // تحت الشاشة فوق شريط الأيقونات السفلي
    view.setAlpha(0f);
    wm.addView(view, wp);
    cur = view;
    view.animate().alpha(1f).setDuration(250).start();
    curDismiss = new Runnable() { public void run() { dismiss(c); } };
    H.postDelayed(curDismiss, 4500);
  }

  static void dismiss(final Context c) {
    final View v = cur; if (v == null) return;
    if (curDismiss != null) H.removeCallbacks(curDismiss);
    v.animate().alpha(0f).setDuration(300).withEndAction(new Runnable() {
      public void run() { if (cur == v) removeNow((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)); }
    }).start();
  }

  static void removeNow(WindowManager wm) {
    if (curDismiss != null) H.removeCallbacks(curDismiss);
    try { if (cur != null) wm.removeView(cur); } catch (Exception ignored) {}
    cur = null;
  }
}
