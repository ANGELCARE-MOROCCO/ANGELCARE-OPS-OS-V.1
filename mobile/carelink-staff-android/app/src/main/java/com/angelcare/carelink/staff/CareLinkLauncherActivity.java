package com.angelcare.carelink.staff;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.content.ClipData;
import androidx.core.content.FileProvider;
import java.io.File;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.*;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

public final class CareLinkLauncherActivity extends Activity {
    private static final int FILE_REQUEST=101, MEDIA_REQUEST=102, LOCATION_REQUEST=103;
    private WebView web;
    private FrameLayout root;
    private LinearLayout notice;
    private TextView message;
    private String lastSafe=CareLinkUrlPolicy.LOGIN;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest mediaRequest;
    private GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;
    private boolean recovering;
    private boolean mainLoadFailed;
    private String pendingMainUrl;
    private String lastTlsDiagnostic;
    private boolean committedMainPage;
    private CareLinkLoadingView loading;
    private Button retry;
    private boolean resumed;
    private long loadGeneration;
    private long visualRequested=-1;
    private long lastSyncSignal;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private static final int NOTIFY_REQUEST=104, CAPTURE_REQUEST=105;
    private Uri captureUri;
    private File captureFile;
    private boolean captureVideo;
    private final Runnable syncSignal=new Runnable(){public void run(){if(!resumed)return;signalSync(false);ui.postDelayed(this,2000);}};
    private final Runnable loadTimeout=()->{if(web!=null&&!mainLoadFailed&&!committedMainPage){mainLoadFailed=true;web.stopLoading();show("Chargement interrompu. Réessayez.");}};

    private boolean trustedPage() { return web != null && CareLinkUrlPolicy.allows(web.getUrl()); }
    private boolean trustedOrigin(String origin) {
        if (origin == null) return false;
        return origin.equals("https://ops.angelcarehub.com") || origin.equals("https://ops.angelcarehub.com:443");
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(6,40,94));
        getWindow().setNavigationBarColor(Color.rgb(6,40,94));
        root=new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        if (Build.VERSION.SDK_INT>=35) {
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return insets;
            });
        }
        web=new WebView(this);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        notice=new LinearLayout(this);
        notice.setOrientation(LinearLayout.VERTICAL);
        notice.setGravity(android.view.Gravity.CENTER);
        notice.setPadding(32,32,32,32);
        notice.setBackgroundColor(Color.WHITE);
        loading=new CareLinkLoadingView(this);
        notice.addView(loading,new LinearLayout.LayoutParams(dp(248),dp(100)));
        message=new TextView(this); message.setTextColor(Color.rgb(6,40,94)); message.setGravity(android.view.Gravity.CENTER); message.setTextSize(16);
        notice.addView(message,new LinearLayout.LayoutParams(-1,-2));
        retry=new Button(this); retry.setText("Réessayer"); retry.setOnClickListener(v->open(lastSafe));
        notice.addView(retry,new LinearLayout.LayoutParams(-2,-2));
        root.addView(notice,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setSaveFormData(false);
        if (Build.VERSION.SDK_INT>=26) s.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                return !CareLinkUrlPolicy.allows(request.getUrl().toString());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,String url) { return !CareLinkUrlPolicy.allows(url); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {
                if (request.isForMainFrame() && !CareLinkUrlPolicy.allows(request.getUrl().toString()))
                    return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",java.util.Collections.emptyMap(),new ByteArrayInputStream("Navigation bloquée".getBytes(StandardCharsets.UTF_8)));
                return null;
            }
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap favicon) {
                if (!CareLinkUrlPolicy.allows(url)) { rejectNavigation(); return; }
                recovering=false;
                mainLoadFailed=false;
                committedMainPage=false;
                pendingMainUrl=url;
                lastTlsDiagnostic=null;
                if (isLogin(url)) stopSync();
                beginLoading();
            }
            @Override public void doUpdateVisitedHistory(WebView view,String url,boolean reload) {
                if (!CareLinkUrlPolicy.allows(url)) rejectNavigation(); else if(isLogin(url))stopSync();
            }
            @Override public void onPageCommitVisible(WebView view,String url) {
                if (!CareLinkUrlPolicy.allows(url) || !trustedPage()) { rejectNavigation(); return; }
                if (mainLoadFailed || recovering) return;
                if (!CareLinkTlsDiagnostic.sameDocument(url,pendingMainUrl)) return;
                maybeReveal(view,url);
            }
            @Override public void onPageFinished(WebView view,String url) {
                if (CareLinkUrlPolicy.allows(url) && CareLinkTlsDiagnostic.sameDocument(url,pendingMainUrl)) maybeReveal(view,url);
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error) {
                if (request.isForMainFrame()) {
                    mainLoadFailed=true;
                    String detail=lastTlsDiagnostic;
                    if (detail==null) detail="WebView "+error.getErrorCode()+" · "+CareLinkTlsDiagnostic.safeHost(request.getUrl().toString());
                    show("Connexion indisponible.\n"+detail+"\nVérifiez votre réseau, la date et Android System WebView.");
                }
            }
            @Override public void onReceivedSslError(WebView view,SslErrorHandler handler,SslError error) {
                // Always reject invalid certificates, including secondary resources.
                handler.cancel();
                String failedUrl=error.getUrl();
                String diagnostic=CareLinkTlsDiagnostic.describe(error.getPrimaryError(),failedUrl);
                boolean main=CareLinkTlsDiagnostic.sameDocument(failedUrl,pendingMainUrl)
                    || (!committedMainPage && CareLinkTlsDiagnostic.sameDocument(failedUrl,view.getUrl()));
                android.util.Log.w("CareLinkTLS",(main?"MAIN ":"RESOURCE ")+diagnostic);
                if (main) {
                    lastTlsDiagnostic=diagnostic;
                    mainLoadFailed=true;
                    show("Connexion sécurisée indisponible.\n"+diagnostic+"\nVérifiez la date et Android System WebView.");
                }
                // Secondary resource stays blocked; do not replace a valid CareLink page.

            }
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail) {
                view.destroy(); web=null; finish(); return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view,int progress){if(progress>=100)maybeReveal(view,view.getUrl());}
            @Override public boolean onCreateWindow(WebView view,boolean dialog,boolean gesture,android.os.Message result) { return false; }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if (!resumed || !trustedPage() || !committedMainPage) { callback.onReceiveValue(null); return true; }
                cancelFile(); fileCallback=callback;
                chooseAttachment(params);
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest request) {
                if (!resumed || !trustedPage() || !trustedOrigin(request.getOrigin().toString()) || mediaRequest!=null) {request.deny();return;}
                List<String> needed=new ArrayList<>();
                for(String resource:request.getResources()) {
                    String perm=resource.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE)?Manifest.permission.RECORD_AUDIO:resource.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE)?Manifest.permission.CAMERA:null;
                    if(perm==null){request.deny();return;}
                    if(checkSelfPermission(perm)!=PackageManager.PERMISSION_GRANTED) needed.add(perm);
                }
                mediaRequest=request;
                if(needed.isEmpty()) confirmMedia(); else requestPermissions(needed.toArray(new String[0]),MEDIA_REQUEST);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) { if(mediaRequest==request) mediaRequest=null; }
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback) {
                if(!resumed||!trustedPage()||!trustedOrigin(origin)||locationCallback!=null){callback.invoke(origin,false,false);return;}
                locationCallback=callback;locationOrigin=origin;
                if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED) confirmLocation();
                else requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION_REQUEST);
            }
        });
        open(incoming(getIntent()));
    }
    private String incoming(Intent intent) {
        String target=intent==null||intent.getData()==null?null:intent.getData().toString();
        return intent!=null&&Intent.ACTION_VIEW.equals(intent.getAction())&&CareLinkUrlPolicy.allows(target)?target:CareLinkUrlPolicy.LOGIN;
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);if(Intent.ACTION_VIEW.equals(intent.getAction())&&intent.getData()!=null&&CareLinkUrlPolicy.allows(intent.getData().toString()))open(incoming(intent));}
    private int dp(int v){return Math.round(v*getResources().getDisplayMetrics().density);}
    private void beginLoading(){loadGeneration++;visualRequested=-1;ui.removeCallbacks(loadTimeout);web.setVisibility(View.VISIBLE);notice.setAlpha(1f);notice.setVisibility(View.VISIBLE);notice.setClickable(true);message.setVisibility(View.GONE);retry.setVisibility(View.GONE);loading.setVisibility(View.VISIBLE);loading.start();ui.postDelayed(loadTimeout,45000);}
    private void show(String text){ui.removeCallbacks(loadTimeout);loadGeneration++;loading.stop();loading.setVisibility(View.GONE);if(web!=null)web.setVisibility(View.INVISIBLE);notice.setAlpha(1f);message.setText(text);message.setVisibility(View.VISIBLE);retry.setVisibility(View.VISIBLE);notice.setVisibility(View.VISIBLE);}
    private void maybeReveal(WebView view,String url){if(view!=web||mainLoadFailed||recovering||committedMainPage||!CareLinkUrlPolicy.allows(url)||!CareLinkTlsDiagnostic.sameDocument(url,pendingMainUrl)||view.getProgress()<100||visualRequested==loadGeneration)return;long generation=loadGeneration;visualRequested=generation;view.postVisualStateCallback(generation,new WebView.VisualStateCallback(){@Override public void onComplete(long id){if(web!=view||id!=loadGeneration||mainLoadFailed||recovering||!trustedPage()||!CareLinkTlsDiagnostic.sameDocument(view.getUrl(),pendingMainUrl))return;committedMainPage=true;lastSafe=view.getUrl();ui.removeCallbacks(loadTimeout);loading.stop();notice.setVisibility(View.GONE);if(resumed){startSyncIfReady();signalSync(true);}}});}
    private boolean isLogin(String url){if(!CareLinkUrlPolicy.allows(url))return true;String p=Uri.parse(url).getPath();return "/carelink/login".equals(p)||"/carelink/login/".equals(p);}
    private void startSyncIfReady(){if(!resumed||!committedMainPage||!trustedPage()||isLogin(web.getUrl()))return;if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED&&!getPreferences(MODE_PRIVATE).getBoolean("notification_prompted",false)){getPreferences(MODE_PRIVATE).edit().putBoolean("notification_prompted",true).apply();requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY_REQUEST);}try{Intent i=new Intent(this,CareLinkSyncService.class);if(Build.VERSION.SDK_INT>=26)startForegroundService(i);else startService(i);}catch(RuntimeException e){android.util.Log.w("CareLinkSync","Service start deferred");}}
    private void stopSync(){stopService(new Intent(this,CareLinkSyncService.class));}
    private void signalSync(boolean force){if(!resumed||!committedMainPage||!trustedPage()||isLogin(web.getUrl())||mainLoadFailed)return;long synced=CareLinkSyncService.lastSuccess; if(force||(synced>0&&synced!=lastSyncSignal)){lastSyncSignal=synced;web.evaluateJavascript("window.dispatchEvent(new Event(\"carelink-native-sync\"))",null);}}
    @Override protected void onResume(){super.onResume();resumed=true;if(web!=null){web.onResume();startSyncIfReady();signalSync(true);}ui.removeCallbacks(syncSignal);ui.post(syncSignal);}
    @Override protected void onPause(){resumed=false;ui.removeCallbacks(syncSignal);if(web!=null)web.onPause();super.onPause();}
    private void open(String url){if(web==null)return; String target=CareLinkUrlPolicy.allows(url)?url:CareLinkUrlPolicy.LOGIN;lastSafe=target;pendingMainUrl=target;mainLoadFailed=false;committedMainPage=false;lastTlsDiagnostic=null;recovering=false;if(isLogin(target))stopSync();beginLoading();web.loadUrl(target);}
    private void rejectNavigation(){if(recovering||web==null)return;recovering=true;stopSync();web.stopLoading();show("Lien hors de CareLink bloqué.");}
    private void confirmMedia(){
        final PermissionRequest r=mediaRequest;if(r==null)return;
        new AlertDialog.Builder(this).setTitle("CareLink").setMessage("Autoriser la caméra ou le microphone pour cette demande ?")
            .setPositiveButton("Autoriser",(d,w)->{if(mediaRequest==r){if(resumed&&trustedPage()&&trustedOrigin(r.getOrigin().toString()))r.grant(r.getResources());else r.deny();mediaRequest=null;}})
            .setNegativeButton("Refuser",(d,w)->denyMedia()).setOnCancelListener(d->denyMedia()).show();
    }
    private void denyMedia(){if(mediaRequest!=null){mediaRequest.deny();mediaRequest=null;}}
    private void confirmLocation(){
        new AlertDialog.Builder(this).setTitle("CareLink").setMessage("Partager votre position avec CareLink ?")
            .setPositiveButton("Autoriser",(d,w)->finishLocation(true)).setNegativeButton("Refuser",(d,w)->finishLocation(false)).setOnCancelListener(d->finishLocation(false)).show();
    }
    private void finishLocation(boolean allow){if(locationCallback!=null){locationCallback.invoke(locationOrigin,allow&&resumed&&trustedPage()&&trustedOrigin(locationOrigin),false);locationCallback=null;}}
    @Override public void onRequestPermissionsResult(int code,String[] perms,int[] results){
        super.onRequestPermissionsResult(code,perms,results);
        if(code==CAPTURE_REQUEST){if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)launchCapture();else cancelFile();}
        if(code==MEDIA_REQUEST){boolean ok=results.length>0;for(int r:results)ok&=r==PackageManager.PERMISSION_GRANTED;if(ok)confirmMedia();else denyMedia();}
        if(code==LOCATION_REQUEST){boolean ok=false;for(int r:results)ok|=r==PackageManager.PERMISSION_GRANTED;if(ok)confirmLocation();else finishLocation(false);}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=FILE_REQUEST)return;
        Uri[] selected=null;
        if(result==RESULT_OK&&trustedPage()&&fileCallback!=null){if(captureUri!=null){if(captureFile!=null&&captureFile.length()>0)selected=new Uri[]{captureUri};}else{Uri[] raw=WebChromeClient.FileChooserParams.parseResult(result,data);if(raw!=null){List<Uri> safe=new ArrayList<>();for(Uri u:raw){if(u!=null&&"content".equals(u.getScheme())&&!getPackageName().concat(".capture").equals(u.getAuthority())&&checkUriPermission(u,android.os.Process.myPid(),android.os.Process.myUid(),Intent.FLAG_GRANT_READ_URI_PERMISSION)==PackageManager.PERMISSION_GRANTED)safe.add(u);}if(!safe.isEmpty())selected=safe.toArray(new Uri[0]);}}}
        if(captureUri!=null)revokeUriPermission(captureUri,Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        if(selected==null&&captureFile!=null)captureFile.delete();captureUri=null;captureFile=null;
        if(fileCallback!=null){ValueCallback<Uri[]> cb=fileCallback;fileCallback=null;cb.onReceiveValue(selected);}
    }
    private void chooseAttachment(WebChromeClient.FileChooserParams params){
        String[] types=params.getAcceptTypes();boolean photo=false,video=false;
        if(types==null||types.length==0){photo=true;video=true;}else for(String type:types){if(type==null||type.isEmpty()||type.equals("*/*")){photo=true;video=true;}else{photo|=type.startsWith("image/");video|=type.startsWith("video/");}}
        final List<String> labels=new ArrayList<>();labels.add("Fichiers et médias");if(photo)labels.add("Prendre une photo");if(video)labels.add("Enregistrer une vidéo");
        if(labels.size()==1){launchPicker(params);return;}
        new AlertDialog.Builder(this).setTitle("Joindre un média").setItems(labels.toArray(new String[0]),(d,i)->{if(i==0)launchPicker(params);else{captureVideo=labels.get(i).contains("vidéo");if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)launchCapture();else requestPermissions(new String[]{Manifest.permission.CAMERA},CAPTURE_REQUEST);}}).setOnCancelListener(d->cancelFile()).show();
    }
    private void launchPicker(WebChromeClient.FileChooserParams params){try{Intent i=params.createIntent();i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivityForResult(i,FILE_REQUEST);}catch(Exception e){cancelFile();}}
    private void launchCapture(){if(fileCallback==null||!trustedPage()){cancelFile();return;}try{File dir=new File(getCacheDir(),"carelink-capture");if(!dir.exists()&&!dir.mkdirs())throw new java.io.IOException("capture directory");File[] old=dir.listFiles();if(old!=null)for(File f:old)if(System.currentTimeMillis()-f.lastModified()>86400000L)f.delete();captureFile=File.createTempFile("capture-",captureVideo?".mp4":".jpg",dir);captureUri=FileProvider.getUriForFile(this,getPackageName()+".capture",captureFile);Intent i=new Intent(captureVideo?MediaStore.ACTION_VIDEO_CAPTURE:MediaStore.ACTION_IMAGE_CAPTURE);i.putExtra(MediaStore.EXTRA_OUTPUT,captureUri);i.setClipData(ClipData.newRawUri("CareLink capture",captureUri));i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);startActivityForResult(i,FILE_REQUEST);}catch(Exception e){cancelFile();}}
    private void cancelFile(){if(captureUri!=null)revokeUriPermission(captureUri,Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);if(captureFile!=null)captureFile.delete();captureUri=null;captureFile=null;if(fileCallback!=null){ValueCallback<Uri[]> cb=fileCallback;fileCallback=null;cb.onReceiveValue(null);}}
    @Override public void onBackPressed(){
        if(web!=null&&web.canGoBack()){WebBackForwardList history=web.copyBackForwardList();int i=history.getCurrentIndex()-1;if(i>=0&&CareLinkUrlPolicy.allows(history.getItemAtIndex(i).getUrl())){web.goBack();return;}}
        super.onBackPressed();
    }
    @Override protected void onStop(){super.onStop();CookieManager.getInstance().flush();}
    @Override protected void onDestroy(){ui.removeCallbacksAndMessages(null);loading.stop();if(isFinishing())stopSync();denyMedia();finishLocation(false);cancelFile();if(web!=null){web.stopLoading();root.removeView(web);web.destroy();web=null;}super.onDestroy();}
}
