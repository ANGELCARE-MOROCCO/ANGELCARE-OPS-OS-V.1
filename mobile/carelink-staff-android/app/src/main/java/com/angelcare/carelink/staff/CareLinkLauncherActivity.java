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
        ImageView logo=new ImageView(this); logo.setImageResource(R.drawable.carelink_splash);
        notice.addView(logo,new LinearLayout.LayoutParams(220,220));
        message=new TextView(this); message.setTextColor(Color.rgb(6,40,94)); message.setGravity(android.view.Gravity.CENTER); message.setTextSize(16);
        notice.addView(message,new LinearLayout.LayoutParams(-1,-2));
        Button retry=new Button(this); retry.setText("Réessayer"); retry.setOnClickListener(v->open(lastSafe));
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
                show("Connexion à CareLink…");
            }
            @Override public void doUpdateVisitedHistory(WebView view,String url,boolean reload) {
                if (!CareLinkUrlPolicy.allows(url)) rejectNavigation();
            }
            @Override public void onPageCommitVisible(WebView view,String url) {
                if (!CareLinkUrlPolicy.allows(url) || !trustedPage()) { rejectNavigation(); return; }
                if (mainLoadFailed || recovering) return;
                committedMainPage=true;
                lastSafe=url; notice.setVisibility(View.GONE); web.setVisibility(View.VISIBLE);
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
            @Override public boolean onCreateWindow(WebView view,boolean dialog,boolean gesture,android.os.Message result) { return false; }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if (!trustedPage()) { callback.onReceiveValue(null); return true; }
                if (fileCallback!=null) fileCallback.onReceiveValue(null);
                fileCallback=callback;
                try { startActivityForResult(params.createIntent(),FILE_REQUEST); } catch(Exception e) { fileCallback.onReceiveValue(null); fileCallback=null; }
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest request) {
                if (!trustedPage() || !trustedOrigin(request.getOrigin().toString()) || mediaRequest!=null) {request.deny();return;}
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
                if(!trustedPage()||!trustedOrigin(origin)||locationCallback!=null){callback.invoke(origin,false,false);return;}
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
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);open(incoming(intent));}
    private void show(String text){if(web!=null)web.setVisibility(View.INVISIBLE);message.setText(text);notice.setVisibility(View.VISIBLE);}
    private void open(String url){if(web==null)return; String target=CareLinkUrlPolicy.allows(url)?url:CareLinkUrlPolicy.LOGIN;lastSafe=target;pendingMainUrl=target;mainLoadFailed=false;committedMainPage=false;lastTlsDiagnostic=null;recovering=false;show("Connexion à CareLink…");web.loadUrl(target);}
    private void rejectNavigation(){if(recovering||web==null)return;recovering=true;web.stopLoading();show("Lien hors de CareLink bloqué.");}
    private void confirmMedia(){
        final PermissionRequest r=mediaRequest;if(r==null)return;
        new AlertDialog.Builder(this).setTitle("CareLink").setMessage("Autoriser la caméra ou le microphone pour cette demande ?")
            .setPositiveButton("Autoriser",(d,w)->{if(mediaRequest==r){if(trustedPage()&&trustedOrigin(r.getOrigin().toString()))r.grant(r.getResources());else r.deny();mediaRequest=null;}})
            .setNegativeButton("Refuser",(d,w)->denyMedia()).setOnCancelListener(d->denyMedia()).show();
    }
    private void denyMedia(){if(mediaRequest!=null){mediaRequest.deny();mediaRequest=null;}}
    private void confirmLocation(){
        new AlertDialog.Builder(this).setTitle("CareLink").setMessage("Partager votre position avec CareLink ?")
            .setPositiveButton("Autoriser",(d,w)->finishLocation(true)).setNegativeButton("Refuser",(d,w)->finishLocation(false)).setOnCancelListener(d->finishLocation(false)).show();
    }
    private void finishLocation(boolean allow){if(locationCallback!=null){locationCallback.invoke(locationOrigin,allow&&trustedPage()&&trustedOrigin(locationOrigin),false);locationCallback=null;}}
    @Override public void onRequestPermissionsResult(int code,String[] perms,int[] results){
        super.onRequestPermissionsResult(code,perms,results);
        if(code==MEDIA_REQUEST){boolean ok=results.length>0;for(int r:results)ok&=r==PackageManager.PERMISSION_GRANTED;if(ok)confirmMedia();else denyMedia();}
        if(code==LOCATION_REQUEST){boolean ok=false;for(int r:results)ok|=r==PackageManager.PERMISSION_GRANTED;if(ok)confirmLocation();else finishLocation(false);}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);if(request==FILE_REQUEST&&fileCallback!=null){fileCallback.onReceiveValue(trustedPage()?WebChromeClient.FileChooserParams.parseResult(result,data):null);fileCallback=null;}
    }
    @Override public void onBackPressed(){
        if(web!=null&&web.canGoBack()){WebBackForwardList history=web.copyBackForwardList();int i=history.getCurrentIndex()-1;if(i>=0&&CareLinkUrlPolicy.allows(history.getItemAtIndex(i).getUrl())){web.goBack();return;}}
        super.onBackPressed();
    }
    @Override protected void onStop(){super.onStop();CookieManager.getInstance().flush();}
    @Override protected void onDestroy(){denyMedia();finishLocation(false);if(fileCallback!=null){fileCallback.onReceiveValue(null);fileCallback=null;}if(web!=null){web.stopLoading();root.removeView(web);web.destroy();web=null;}super.onDestroy();}
}
