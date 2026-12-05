#!/usr/bin/env bash
# Run once on a trusted workstation with authenticated GitHub CLI and JDK.
# Never prints key material or commits a private key. Reuses existing local identity.
set -euo pipefail
umask 077
REPO=ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1
BRANCH=feat/kidflix-android-r1-20261205
ENVIRONMENT=kidflix-android-release
DIR="$HOME/.kidflix-android-release"
ASSET=apps/marketplace-web/public/.well-known/assetlinks.json
for cmd in gh keytool openssl python3; do command -v "$cmd" >/dev/null; done
gh auth status
mkdir -p "$DIR"; chmod 700 "$DIR"
if ! gh api "repos/$REPO/environments/$ENVIRONMENT" >/dev/null 2>&1; then
  gh api --method PUT "repos/$REPO/environments/$ENVIRONMENT" >/dev/null
fi
# No accidental signing-identity rotation if the original local backup is missing.
remote_names=$(gh secret list --repo "$REPO" --env "$ENVIRONMENT" --json name --jq '.[].name')
if [ ! -f "$DIR/kidflix.p12" ] && [ ! -f "$DIR/password" ]; then
  if printf '%s\n' "$remote_names" | grep -q '^KIDFLIX_ANDROID_KEYSTORE'; then echo 'Existing remote identity: restore your original key backup before continuing.' >&2; exit 1; fi
  openssl rand -hex 32 > "$DIR/password"
  keytool -genkeypair -alias kidflix -keyalg RSA -keysize 3072 -validity 10000 -storetype PKCS12 -keystore "$DIR/kidflix.p12" -storepass:file "$DIR/password" -dname "CN=KidFlix, O=AngelCare, C=MA"
fi
test -s "$DIR/kidflix.p12" && test -s "$DIR/password"
fingerprint=$(keytool -exportcert -alias kidflix -keystore "$DIR/kidflix.p12" -storepass:file "$DIR/password" | openssl dgst -sha256 -binary | od -An -v -tx1 | tr -d ' \n' | sed 's/../&:/g;s/:$//' | tr '[:lower:]' '[:upper:]')
test "$(printf '%s' "$fingerprint" | wc -c | tr -d ' ')" = 95
existing=$(gh variable list --repo "$REPO" --env "$ENVIRONMENT" --json name,value --jq '.[] | select(.name=="KIDFLIX_ANDROID_CERT_SHA256") | .value')
if [ -n "$existing" ] && [ "$existing" != "$fingerprint" ]; then echo 'Certificate mismatch: refusing rotation.' >&2; exit 1; fi
# Preserve all existing domain associations; fail if KidFlix is already associated with a different key.
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
gh api "repos/$REPO/contents/$ASSET?ref=$BRANCH" > "$work/current.json"
export KIDFLIX_CERT="$fingerprint" KIDFLIX_BRANCH="$BRANCH"
python3 - "$work/current.json" "$work/update.json" <<'PY'
import json,base64,os,sys
r=json.load(open(sys.argv[1])); doc=json.loads(base64.b64decode(r["content"]))
fp=os.environ["KIDFLIX_CERT"]
entries=[v for v in doc if v.get("target",{}).get("package_name")=="com.angelcare.kidflix"]
if entries:
    assert len(entries)==1 and entries[0]["target"]["sha256_cert_fingerprints"]==[fp],"KidFlix association differs; refusing rotation"
else:
    doc.append({"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"com.angelcare.kidflix","sha256_cert_fingerprints":[fp]}})
raw=(json.dumps(doc,indent=2)+"\n").encode()
if raw==base64.b64decode(r["content"]):
    print("Domain association already present; signing can be retriggered via workflow dispatch once merged.")
    sys.exit(0)
json.dump({"message":"ci(kidflix): authorize permanent signed R1 build","branch":os.environ["KIDFLIX_BRANCH"],"sha":r["sha"],"content":base64.b64encode(raw).decode()},open(sys.argv[2],"w"))
PY
# Secret values travel via stdin; do not log or paste them.
openssl base64 -A -in "$DIR/kidflix.p12" | gh secret set KIDFLIX_ANDROID_KEYSTORE_B64 --repo "$REPO" --env "$ENVIRONMENT"
tr -d '\r\n' < "$DIR/password" | gh secret set KIDFLIX_ANDROID_KEYSTORE_PASSWORD --repo "$REPO" --env "$ENVIRONMENT"
gh variable set KIDFLIX_ANDROID_CERT_SHA256 --repo "$REPO" --env "$ENVIRONMENT" --body "$fingerprint"
if [ -s "$work/update.json" ]; then
  gh api --method PUT "repos/$REPO/contents/$ASSET" --input "$work/update.json" --jq '.commit.sha'
else
  gh workflow run build-kidflix-android.yml --repo "$REPO" --ref "$BRANCH" -f sign_release=true
fi
printf '\nKIDFLIX_PERMANENT_SIGNING_CONFIGURED\nCertificate: %s\nBack up %s securely; never regenerate this identity.\n' "$fingerprint" "$DIR"
