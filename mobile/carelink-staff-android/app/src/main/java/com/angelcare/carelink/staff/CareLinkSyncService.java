package com.angelcare.carelink.staff;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.webkit.CookieManager;
import org.json.*;
import javax.net.ssl.HttpsURLConnection;
import java.net.URL;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

public final class CareLinkSyncService extends Service {
 static final String ENDPOINT="https://ops.angelcarehub.com/api/carelink/mobile";
 static final long INTERVAL_MINUTES=10;
 static volatile long lastSuccess;
 private static final int STATUS_ID=201, ALERT_ID=202;
 private ScheduledExecutorService executor;
 private volatile boolean stopped;
 private volatile HttpsURLConnection connection;
 private String session;
 private final Set<String> seen=new LinkedHashSet<>();
 private NotificationManager manager;
 @Override public void onCreate(){super.onCreate();manager=getSystemService(NotificationManager.class);if(Build.VERSION.SDK_INT>=26){NotificationChannel status=new NotificationChannel("carelink_sync","CareLink synchronization",NotificationManager.IMPORTANCE_LOW);manager.createNotificationChannel(status);NotificationChannel alerts=new NotificationChannel("carelink_updates","CareLink notifications",NotificationManager.IMPORTANCE_DEFAULT);alerts.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);manager.createNotificationChannel(alerts);}}
 private Notification.Builder builder(String channel){return Build.VERSION.SDK_INT>=26?new Notification.Builder(this,channel):new Notification.Builder(this);}
 private PendingIntent open(boolean inbox){Intent i=new Intent(this,CareLinkLauncherActivity.class);i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);if(inbox)i.setAction(Intent.ACTION_VIEW).setData(Uri.parse("https://ops.angelcarehub.com/carelink/notifications"));else i.setAction(Intent.ACTION_MAIN);return PendingIntent.getActivity(this,inbox?2:1,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);}
 @Override public int onStartCommand(Intent intent,int flags,int id){if(executor!=null)return START_NOT_STICKY;startForeground(STATUS_ID,builder("carelink_sync").setSmallIcon(R.drawable.ic_carelink_notification).setContentTitle("CareLink").setContentText("Synchronisation active").setContentIntent(open(false)).setOngoing(true).setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PRIVATE).build());executor=Executors.newSingleThreadScheduledExecutor();executor.scheduleWithFixedDelay(this::sync,0,INTERVAL_MINUTES,TimeUnit.MINUTES);return START_NOT_STICKY;}
 static String sessionToken(String cookie){if(cookie==null)return null;for(String part:cookie.split(";")){String p=part.trim();if(p.startsWith("angelcare_ops_session=")&&p.length()>"angelcare_ops_session=".length())return p.substring("angelcare_ops_session=".length());}return null;}
 private void sync(){if(stopped)return;HttpsURLConnection c=null;try{
  String cookie=CookieManager.getInstance().getCookie(ENDPOINT),token=sessionToken(cookie);
  if(token==null){clearAndStop();return;}if(!token.equals(session)){session=token;seen.clear();manager.cancel(ALERT_ID);lastSuccess=0;}
  c=(HttpsURLConnection)new URL(ENDPOINT).openConnection();connection=c;c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(20000);c.setUseCaches(false);c.setRequestMethod("GET");c.setRequestProperty("Accept","application/json");c.setRequestProperty("Cookie",cookie);
  int status=c.getResponseCode();if(status==401||status==403||status==423){clearAndStop();return;}if(status!=200)return;
  ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=c.getInputStream()){byte[] buf=new byte[8192];int n;long deadline=SystemClock.elapsedRealtime()+30000;while((n=in.read(buf))!=-1){if(stopped||SystemClock.elapsedRealtime()>deadline||out.size()+n>8*1024*1024)return;out.write(buf,0,n);}}
  JSONObject data=new JSONObject(out.toString(StandardCharsets.UTF_8.name()));if(!data.optBoolean("ok")||data.optJSONObject("agent")==null||!data.optJSONObject("agent").has("id")||!Arrays.asList("live-db","live-empty").contains(data.optString("source")))return;
  if(stopped||!token.equals(sessionToken(CookieManager.getInstance().getCookie(ENDPOINT))))return;
  lastSuccess=SystemClock.elapsedRealtime();
  int count=0;for(String kind:new String[]{"notifications","messages"}){JSONArray list=data.optJSONArray(kind);if(list==null)continue;for(int n=0;n<list.length();n++){JSONObject item=list.optJSONObject(n);if(item==null||!item.optBoolean("unread")||item.optString("id").isEmpty())continue;String key=kind+":"+item.optString("id");if(!seen.contains(key))count++;seen.add(key);}}
  while(seen.size()>2000){Iterator<String> i=seen.iterator();i.next();i.remove();}
  if(!stopped&&count>0&&(Build.VERSION.SDK_INT<33||checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED)){
   manager.notify(ALERT_ID,builder("carelink_updates").setSmallIcon(R.drawable.ic_carelink_notification).setContentTitle("CareLink").setContentText(count+" nouvelle(s) notification(s) ou message(s)").setContentIntent(open(true)).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).setCategory(Notification.CATEGORY_STATUS).build());
  }
 }catch(Exception e){android.util.Log.w("CareLinkSync","Sync unavailable; next scheduled attempt");}finally{if(c!=null)c.disconnect();connection=null;}}
 private void clearAndStop(){manager.cancel(ALERT_ID);lastSuccess=0;stopSelf();}
 @Override public void onTimeout(int startId,int fgsType){stopSelf();}
 @Override public void onTaskRemoved(Intent root){stopSelf();super.onTaskRemoved(root);}
 @Override public void onDestroy(){stopped=true;HttpsURLConnection c=connection;if(c!=null)c.disconnect();if(executor!=null)executor.shutdownNow();stopForeground(STOP_FOREGROUND_REMOVE);manager.cancel(ALERT_ID);lastSuccess=0;super.onDestroy();}
 @Override public IBinder onBind(Intent intent){return null;}
}
