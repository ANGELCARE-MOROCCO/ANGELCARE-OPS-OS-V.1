from pathlib import Path
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
a=root/'app/src/main'
ns='{http://schemas.android.com/apk/res/android}'
manifest=ET.parse(a/'AndroidManifest.xml').getroot()
app=manifest.find('application')
assert app.attrib[ns+'usesCleartextTraffic']=='false'
assert app.attrib[ns+'allowBackup']=='false'
links=[f for f in app.findall('.//intent-filter') if f.attrib.get(ns+'autoVerify')=='true']
assert len(links)==1
assert {(d.attrib[ns+'scheme'],d.attrib[ns+'host'],d.attrib.get(ns+'path'),d.attrib.get(ns+'pathPrefix')) for d in links[0].findall('data')}=={('https','ops.angelcarehub.com','/carelink',None),('https','ops.angelcarehub.com',None,'/carelink/')}
strings=ET.parse(a/'res/values/strings.xml').getroot()
assert strings.find("string[@name='launch_url']").text=='https://ops.angelcarehub.com/carelink/login?next=%2Fcarelink'
for path in (a/'res').rglob('*.xml'): ET.parse(path)
gradle=(root/'app/build.gradle').read_text()
assert "applicationId 'com.angelcare.carelink.staff'" in gradle and 'debuggable false' in gradle
assert 'signingConfig signingConfigs.debug' not in gradle
assert (a/'res/mipmap-anydpi-v26/ic_launcher.xml').is_file()
src=(a/'java/com/angelcare/carelink/staff/CareLinkLauncherActivity.java').read_text()
for marker in ['shouldOverrideUrlLoading','shouldInterceptRequest','onPageStarted','doUpdateVisitedHistory','onPageCommitVisible','handler.cancel()','setAllowFileAccess(false)','setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW)']:
    assert marker in src,marker
assert 'addJavascriptInterface' not in src
assert 'handler.proceed(' not in src
assert 'CareLinkTlsDiagnostic.describe' in src
assert 'if (mainLoadFailed || recovering) return;' in src
print('CARELINK_NATIVE_DOMAIN_SOURCE=PASS')
