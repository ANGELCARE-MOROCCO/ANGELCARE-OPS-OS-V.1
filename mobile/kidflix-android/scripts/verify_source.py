from pathlib import Path
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
main=root/'app/src/main'
a='{http://schemas.android.com/apk/res/android}'
manifest=ET.parse(main/'AndroidManifest.xml').getroot()
assert {p.get(a+'name') for p in manifest.findall('uses-permission')}=={'android.permission.INTERNET'}
app=manifest.find('application')
assert app.get(a+'usesCleartextTraffic')=='false' and app.get(a+'allowBackup')=='false'
assert not app.findall('service') and not app.findall('provider')
activity=app.find('activity')
links=[f for f in activity.findall('intent-filter') if f.get(a+'autoVerify')=='true']
assert len(links)==1
assert {(x.get(a+'scheme'),x.get(a+'host'),x.get(a+'path'),x.get(a+'pathPrefix')) for x in links[0].findall('data')}=={('https','my.angelcarehub.com','/kidflix',None),('https','my.angelcarehub.com',None,'/kidflix/')}
code=(main/'java/com/angelcare/kidflix/KidFlixLauncherActivity.java').read_text()
for token in ['handler.cancel()','setAllowFileAccess(false)','setAllowContentAccess(false)','MIXED_CONTENT_NEVER_ALLOW','setAcceptThirdPartyCookies(web,false)','setWebContentsDebuggingEnabled(false)','postVisualStateCallback','request.deny()','onShowCustomView','onReceivedHttpError','onRenderProcessGone','getOnBackPressedDispatcher().addCallback']:
    assert token in code,token
for token in ['handler.proceed()','addJavascriptInterface','startActivity(','requestPermissions(','CareLinkSyncService']:
    assert token not in code,token
assert (main/'res/drawable-nodpi/kidflix_brand.png').stat().st_size>10000
print('KIDFLIX_SOURCE_POLICY=PASS')
