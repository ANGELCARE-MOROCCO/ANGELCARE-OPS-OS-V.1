package com.angelcare.kidflix;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import android.content.Intent;
import android.app.DownloadManager;
import android.os.Environment;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.*;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/** Dedicated native shell. No native bridge, staff services, device permissions or browser escape. */
public final class KidFlixLauncherActivity extends ComponentActivity {
    private WebView web;
    private FrameLayout root,webContainer;
    private LinearLayout notice;
    private TextView message;
    private Button retry,home;
    private ProgressBar progress;
    private View fullScreen;
    private WebChromeClient.CustomViewCallback fullScreenCallback;
    private int savedUi;
    private String lastSafe=KidFlixUrlPolicy.HOME,pendingUrl;
    private boolean failed,committed,recovering;
    private long generation,visualRequested=-1;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final Runnable timeout=()->{if(web!=null&&!committed&&!failed){web.stopLoading();showError(R.string.connection_error);}};

    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private boolean trusted(){return web!=null&&KidFlixUrlPolicy.allows(web.getUrl());}
    private String incoming(Intent i){String url=i==null||i.getData()==null?null:i.getData().toString();return i!=null&&Intent.ACTION_VIEW.equals(i.getAction())&&KidFlixUrlPolicy.allows(url)?url:KidFlixUrlPolicy.HOME;}
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.WHITE);getWindow().setNavigationBarColor(Color.WHITE);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|(Build.VERSION.SDK_INT>=26?View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR:0));
        if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
        root=new FrameLayout(this);root.setBackgroundColor(Color.WHITE);
        root.setOnApplyWindowInsetsListener((v,insets)->{
            if(Build.VERSION.SDK_INT>=30){android.graphics.Insets b=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());v.setPadding(fullScreen==null?b.left:0,fullScreen==null?b.top:0,fullScreen==null?b.right:0,fullScreen==null?b.bottom:0);}
            return insets;
        });
        webContainer=new FrameLayout(this);root.addView(webContainer,new FrameLayout.LayoutParams(-1,-1));
        notice=new LinearLayout(this);notice.setOrientation(LinearLayout.VERTICAL);notice.setGravity(Gravity.CENTER);notice.setPadding(dp(20),dp(20),dp(20),dp(20));notice.setBackgroundColor(Color.WHITE);notice.setClickable(true);
        ImageView logo=new ImageView(this);logo.setImageResource(R.drawable.kidflix_brand);logo.setScaleType(ImageView.ScaleType.FIT_CENTER);logo.setContentDescription(getString(R.string.app_name));notice.addView(logo,new LinearLayout.LayoutParams(dp(124),dp(124)));
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setIndeterminate(false);progress.setMax(100);LinearLayout.LayoutParams bar=new LinearLayout.LayoutParams(dp(200),dp(6));bar.topMargin=dp(18);notice.addView(progress,bar);
        message=new TextView(this);message.setGravity(Gravity.CENTER);message.setTextColor(Color.rgb(47,42,76));message.setTextSize(15);message.setPadding(0,dp(14),0,dp(8));message.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);notice.addView(message,new LinearLayout.LayoutParams(-1,-2));
        retry=new Button(this);retry.setText(R.string.retry);retry.setOnClickListener(v->open(lastSafe));notice.addView(retry,new LinearLayout.LayoutParams(-2,-2));
        home=new Button(this);home.setText(R.string.home);home.setOnClickListener(v->open(KidFlixUrlPolicy.HOME));notice.addView(home,new LinearLayout.LayoutParams(-2,-2));
        root.addView(notice,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
        createWeb();
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){@Override public void handleOnBackPressed(){handleKidFlixBack();}});
        String previous=state==null?null:state.getString("lastSafe");
        open(Intent.ACTION_VIEW.equals(getIntent().getAction())?incoming(getIntent()):KidFlixUrlPolicy.allows(previous)?previous:KidFlixUrlPolicy.HOME);
    }
    private void exportPdf(String url){
        if(!trusted()||!committed||failed||!KidFlixUrlPolicy.allowsPdfDownload(url))return;
        try{
            DownloadManager.Request request=new DownloadManager.Request(Uri.parse(url));
            request.setMimeType("application/pdf");request.setTitle("KidFlix PDF");
            request.addRequestHeader("User-Agent",web.getSettings().getUserAgentString());
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            String name="KidFlix-"+System.currentTimeMillis()+".pdf";
            if(Build.VERSION.SDK_INT>=29)request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,name);
            else request.setDestinationInExternalFilesDir(this,Environment.DIRECTORY_DOWNLOADS,name);
            DownloadManager manager=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);
            if(manager==null)throw new IllegalStateException();manager.enqueue(request);
        }catch(Exception error){Toast.makeText(this,R.string.pdf_download_failed,Toast.LENGTH_LONG).show();}
    }
    private void createWeb(){
        web=new WebView(this);web.setBackgroundColor(Color.WHITE);webContainer.addView(web,new FrameLayout.LayoutParams(-1,-1));
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        // Presentation capability only; no native bridge or permission changes.
        s.setUserAgentString(s.getUserAgentString()+" KidFlixAPK/1.0.2 KidFlixExport/1");
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
        s.setGeolocationEnabled(false);s.setMediaPlaybackRequiresUserGesture(true);s.setSaveFormData(false);s.setCacheMode(WebSettings.LOAD_DEFAULT);
        if(Build.VERSION.SDK_INT>=26)s.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setDownloadListener((url,userAgent,contentDisposition,mimeType,contentLength)->{if("application/pdf".equals(mimeType))exportPdf(url);});
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){if(r.isForMainFrame()&&KidFlixUrlPolicy.allowsPdfDownload(r.getUrl().toString())){exportPdf(r.getUrl().toString());return true;}return r.isForMainFrame()&&!KidFlixUrlPolicy.allows(r.getUrl().toString());}
            @Override public boolean shouldOverrideUrlLoading(WebView v,String url){if(KidFlixUrlPolicy.allowsPdfDownload(url)){exportPdf(url);return true;}return !KidFlixUrlPolicy.allows(url);}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                if(r.isForMainFrame()&&!KidFlixUrlPolicy.allows(r.getUrl().toString()))return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
                return null;
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap favicon){
                if(v!=web)return;if(!KidFlixUrlPolicy.allows(url)){reject();return;}
                pendingUrl=url;beginLoading();
            }
            @Override public void doUpdateVisitedHistory(WebView v,String url,boolean reload){if(v!=web)return;if(!KidFlixUrlPolicy.allows(url))reject();else if(committed&&!failed)lastSafe=url;}
            @Override public void onPageCommitVisible(WebView v,String url){reveal(v,url);}
            @Override public void onPageFinished(WebView v,String url){reveal(v,url);}
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){if(v==web&&r.isForMainFrame())showError(R.string.connection_error);}
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){if(v==web&&r.isForMainFrame())showError(R.string.page_error);}
            @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,SslError error){
                handler.cancel();
                if(v==web&&(KidFlixTlsDiagnostic.sameDocument(error.getUrl(),pendingUrl)||(!committed&&KidFlixTlsDiagnostic.sameDocument(error.getUrl(),v.getUrl()))))showError(R.string.tls_error);
            }
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){
                if(v!=web)return true;exitFullScreen();webContainer.removeView(v);web=null;v.destroy();showError(R.string.page_error);return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView v,int value){if(v==web&&!failed){progress.setProgress(value);if(value>=100)reveal(v,v.getUrl());}}
            @Override public boolean onCreateWindow(WebView v,boolean dialog,boolean gesture,android.os.Message result){return false;}
            @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){cb.invoke(origin,false,false);}
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){cb.onReceiveValue(null);return true;}
            @Override public void onShowCustomView(View view,CustomViewCallback callback){
                if(fullScreen!=null||!trusted()||!committed||failed){callback.onCustomViewHidden();return;}
                fullScreen=view;fullScreenCallback=callback;savedUi=getWindow().getDecorView().getSystemUiVisibility();
                root.addView(view,new FrameLayout.LayoutParams(-1,-1));view.setBackgroundColor(Color.BLACK);webContainer.setVisibility(View.GONE);
                getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
                if(Build.VERSION.SDK_INT>=30&&getWindow().getInsetsController()!=null){getWindow().getInsetsController().setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);getWindow().getInsetsController().hide(WindowInsets.Type.systemBars());}
                root.requestApplyInsets();view.setKeepScreenOn(true);
            }
            @Override public void onHideCustomView(){exitFullScreen();}
        });
    }
    private void exitFullScreen(){if(fullScreen==null)return;fullScreen.setKeepScreenOn(false);root.removeView(fullScreen);fullScreen=null;webContainer.setVisibility(View.VISIBLE);getWindow().getDecorView().setSystemUiVisibility(savedUi);if(Build.VERSION.SDK_INT>=30&&getWindow().getInsetsController()!=null)getWindow().getInsetsController().show(WindowInsets.Type.systemBars());root.requestApplyInsets();WebChromeClient.CustomViewCallback cb=fullScreenCallback;fullScreenCallback=null;if(cb!=null)cb.onCustomViewHidden();}
    private void open(String url){String target=KidFlixUrlPolicy.allows(url)?url:KidFlixUrlPolicy.HOME;exitFullScreen();if(web==null)createWeb();lastSafe=target;pendingUrl=target;beginLoading();web.loadUrl(target);}
    private void beginLoading(){exitFullScreen();generation++;visualRequested=-1;failed=false;committed=false;recovering=false;ui.removeCallbacks(timeout);web.setVisibility(View.VISIBLE);notice.setVisibility(View.VISIBLE);progress.setProgress(0);progress.setVisibility(View.VISIBLE);message.setText(R.string.loading);retry.setVisibility(View.GONE);home.setVisibility(View.GONE);ui.postDelayed(timeout,45000);}
    private void showError(int resource){exitFullScreen();failed=true;committed=false;generation++;ui.removeCallbacks(timeout);if(web!=null)web.setVisibility(View.INVISIBLE);progress.setVisibility(View.GONE);message.setText(resource);retry.setVisibility(View.VISIBLE);home.setVisibility(View.VISIBLE);notice.setVisibility(View.VISIBLE);}
    private void reject(){if(recovering||web==null)return;recovering=true;web.stopLoading();showError(R.string.blocked);}
    private void reveal(WebView v,String url){
        if(v!=web||failed||recovering||committed||!trusted()||!KidFlixUrlPolicy.allows(url)||!KidFlixTlsDiagnostic.sameDocument(url,pendingUrl)||v.getProgress()<100||visualRequested==generation)return;
        long token=generation;visualRequested=token;
        v.postVisualStateCallback(token,new WebView.VisualStateCallback(){@Override public void onComplete(long id){if(v!=web||id!=generation||failed||recovering||!trusted()||!KidFlixTlsDiagnostic.sameDocument(v.getUrl(),pendingUrl))return;committed=true;lastSafe=v.getUrl();ui.removeCallbacks(timeout);notice.setVisibility(View.GONE);}});
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);if(Intent.ACTION_VIEW.equals(intent.getAction())&&intent.getData()!=null&&KidFlixUrlPolicy.allows(intent.getData().toString()))open(incoming(intent));}
    @Override protected void onSaveInstanceState(Bundle b){b.putString("lastSafe",lastSafe);super.onSaveInstanceState(b);}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override protected void onStop(){CookieManager.getInstance().flush();super.onStop();}
    private void handleKidFlixBack(){if(fullScreen!=null){exitFullScreen();return;}if(failed){open(KidFlixUrlPolicy.HOME);return;}if(web!=null&&web.canGoBack()){WebBackForwardList h=web.copyBackForwardList();int i=h.getCurrentIndex()-1;if(i>=0&&KidFlixUrlPolicy.allows(h.getItemAtIndex(i).getUrl())){web.goBack();return;}}finish();}
    @Override protected void onDestroy(){ui.removeCallbacksAndMessages(null);exitFullScreen();if(web!=null){web.stopLoading();webContainer.removeView(web);web.destroy();web=null;}super.onDestroy();}
}
