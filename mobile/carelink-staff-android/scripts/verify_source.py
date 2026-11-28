from pathlib import Path
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
a=root/'app/src/main'
ns={'a':'http://schemas.android.com/apk/res/android'}
manifest=ET.parse(a/'AndroidManifest.xml').getroot()
app=manifest.find('application')
assert app.attrib['{'+ns['a']+'}usesCleartextTraffic']=='false'
assert app.attrib['{'+ns['a']+'}allowBackup']=='false'
assert not any(x.attrib.get('{'+ns['a']+'}name')=='android.intent.action.VIEW' for x in manifest.findall('.//action'))
strings=ET.parse(a/'res/values/strings.xml').getroot()
assert strings.find("string[@name='launch_url']").text=='https://carelink.angelcarehub.com/carelink/login'
for path in (a/'res').rglob('*.xml'): ET.parse(path)
gradle=(root/'app/build.gradle').read_text()
assert "applicationId 'com.angelcare.carelink.staff'" in gradle and 'debuggable false' in gradle and "signingConfig signingConfigs.carelinkRelease" in gradle
assert 'signingConfig signingConfigs.debug' not in gradle
assert (a/'res/mipmap-anydpi-v26/ic_launcher.xml').is_file()
assert (a/'res/drawable/carelink_foreground.xml').is_file()
assert 'setIntent(new Intent(Intent.ACTION_MAIN)' in (a/'java/com/angelcare/carelink/staff/CareLinkLauncherActivity.java').read_text()
print('CARELINK_ANDROID_SOURCE=PASS')
