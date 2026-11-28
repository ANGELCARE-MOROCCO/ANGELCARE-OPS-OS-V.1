package com.angelcare.carelink.staff;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.ImageView;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** The exported launcher does not accept arbitrary deep links, shares or file intents. */
public final class CareLinkLauncherActivity extends LauncherActivity {
    @Override protected void onCreate(Bundle state) {
        setIntent(new Intent(Intent.ACTION_MAIN).setFlags(getIntent().getFlags() & Intent.FLAG_ACTIVITY_NEW_TASK));
        super.onCreate(state);
    }
    @Override protected Uri getLaunchingUrl() {
        return Uri.parse(getString(R.string.launch_url));
    }
    @Override protected ImageView.ScaleType getSplashImageScaleType() {
        return ImageView.ScaleType.CENTER_INSIDE;
    }
}
