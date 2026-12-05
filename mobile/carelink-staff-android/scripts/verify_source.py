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
import hashlib,ssl,subprocess
assert app.attrib[ns+'networkSecurityConfig']=='@xml/network_security_config'
config=ET.parse(a/'res/xml/network_security_config.xml').getroot()
base=config.findall('base-config')
assert len(base)==1 and base[0].attrib=={'cleartextTrafficPermitted':'false'}
assert [x.attrib for x in base[0].findall('trust-anchors/certificates')]==[{'src':'system'}]
domains=config.findall('domain-config')
assert len(domains)==1 and domains[0].attrib=={'cleartextTrafficPermitted':'false'}
assert len(domains[0].findall('domain'))==1
d=domains[0].find('domain')
assert d.text=='ops.angelcarehub.com' and d.attrib=={'includeSubdomains':'false'}
assert [x.attrib for x in domains[0].findall('trust-anchors/certificates')]==[{'src':'system'},{'src':'@raw/isrg_root_ye'}]
assert not config.findall('.//debug-overrides')
pem=a/'res/raw/isrg_root_ye.pem'
assert hashlib.sha256(ssl.PEM_cert_to_DER_cert(pem.read_text())).hexdigest()=='e14ffcad5b0025731006caa43a121a22d8e9700f4fb9cf852f02a708aa5d5666'
subprocess.run(['openssl','verify','-check_ss_sig','-CAfile',str(pem),str(pem)],check=True,timeout=10)
print('CARELINK_DOMAIN_SCOPED_TRUST=PASS')
print('CARELINK_NATIVE_DOMAIN_SOURCE=PASS')

services=[x for x in app.findall('service') if x.attrib.get(ns+'name')=='.CareLinkSyncService']
assert len(services)==1 and services[0].attrib.get(ns+'exported')=='false' and services[0].attrib.get(ns+'stopWithTask')=='true' and services[0].attrib.get(ns+'foregroundServiceType')=='dataSync'
assert 'CareLinkLoadingView' in src and 'postVisualStateCallback' in src and 'carelink-native-sync' in src
assert 'FileProvider.getUriForFile' in src and 'FLAG_GRANT_READ_URI_PERMISSION' in src
sync=(a/'java/com/angelcare/carelink/staff/CareLinkSyncService.java').read_text()
assert 'INTERVAL_MINUTES=10' in sync and 'setInstanceFollowRedirects(false)' in sync and 'START_NOT_STICKY' in sync
assert 'https://ops.angelcarehub.com/api/carelink/mobile' in sync and 'setRequestMethod("GET")' in sync
assert 'setHostnameVerifier' not in sync and 'setSSLSocketFactory' not in sync
print('CARELINK_R14_NATIVE_FEATURES=PASS')
