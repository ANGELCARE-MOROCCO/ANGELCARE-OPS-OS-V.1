#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
$Repo = 'ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1'
$Branch = 'feat/kidflix-android-r1-20261205'
$ReleaseEnv = 'kidflix-android-release'
$Asset = 'apps/marketplace-web/public/.well-known/assetlinks.json'
$Gh = (Get-Command gh.exe -ErrorAction Stop).Source
$Utf8 = New-Object System.Text.UTF8Encoding($false)
function Invoke-Gh([string[]]$Arguments) {
    $output = & $Gh @Arguments
    if ($LASTEXITCODE -ne 0) { throw ('GitHub CLI failed: ' + ($Arguments[0..([Math]::Min(1,$Arguments.Count-1))] -join ' ')) }
    return $output
}
function Write-PrivateText([string]$Path,[string]$Value) {
    [IO.File]::WriteAllText($Path,$Value,$Utf8)
}
function Send-Secret([string]$Name,[string]$InputFile) {
    # Redirect stdin rather than placing secrets on the process command line.
    $proc = Start-Process -FilePath $Gh -ArgumentList @('secret','set',$Name,'--repo',$Repo,'--env',$ReleaseEnv) -RedirectStandardInput $InputFile -NoNewWindow -Wait -PassThru
    if ($proc.ExitCode -ne 0) { throw "Secret upload failed: $Name" }
}
function Invoke-Keytool([string[]]$Arguments) {
    & $Keytool @Arguments
    if ($LASTEXITCODE -ne 0) { throw 'Java keytool failed.' }
}
Write-Host '=== KIDFLIX R1 WINDOWS SIGNING ==='
Invoke-Gh @('auth','status') | Out-Host
$kt = Get-Command keytool.exe -ErrorAction SilentlyContinue
if ($kt) { $Keytool = $kt.Source }
elseif ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME 'bin\keytool.exe'))) { $Keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe' }
else {
    $roots = @("$env:ProgramFiles\Eclipse Adoptium","$env:ProgramFiles\Java","$env:ProgramFiles\Microsoft","$env:ProgramFiles\Android\Android Studio\jbr")
    $candidates = @(foreach ($r in $roots) {
        if (Test-Path (Join-Path $r 'bin\keytool.exe')) { Get-Item (Join-Path $r 'bin\keytool.exe') }
        if (Test-Path $r) { Get-ChildItem $r -Directory -Filter 'jdk*' -ErrorAction SilentlyContinue | ForEach-Object { $k=Join-Path $_.FullName 'bin\keytool.exe'; if(Test-Path $k){Get-Item $k} } }
    })
    if (!$candidates.Count) { throw 'JDK not found. Install with: winget install --id EclipseAdoptium.Temurin.17.JDK -e ; then rerun.' }
    $Keytool = ($candidates | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
# Check the release branch and signing workflow before provisioning credentials.
$branchRef = [Uri]::EscapeDataString($Branch)
$workflow = (Invoke-Gh @('api',"repos/$Repo/contents/.github/workflows/build-kidflix-android.yml?ref=$branchRef") | Out-String | ConvertFrom-Json)
$workflowText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($workflow.content))
if (!$workflowText.Contains('ci(kidflix): authorize permanent signed R1 build') -or !$workflowText.Contains('environment: kidflix-android-release')) { throw 'Unexpected signing workflow. No key provisioned.' }
$environments = @(Invoke-Gh @('api','--paginate',"repos/$Repo/environments",'--jq','.environments[].name'))
if ($environments -notcontains $ReleaseEnv) {
    Invoke-Gh @('api','--method','PUT',"repos/$Repo/environments/$ReleaseEnv",'--silent') | Out-Null
}
$secretNames = @(Invoke-Gh @('secret','list','--repo',$Repo,'--env',$ReleaseEnv,'--json','name','--jq','.[].name'))
$existing = ((Invoke-Gh @('variable','list','--repo',$Repo,'--env',$ReleaseEnv,'--json','name,value','--jq','.[] | select(.name=="KIDFLIX_ANDROID_CERT_SHA256") | .value')) -join '').Trim().ToUpperInvariant()
$Dir = Join-Path $env:USERPROFILE '.kidflix-android-release'
$Store = Join-Path $Dir 'kidflix.p12'
$Pass = Join-Path $Dir 'password'
$hasStore = Test-Path $Store
$hasPass = Test-Path $Pass
if ($hasStore -xor $hasPass) { throw "Incomplete local key backup in $Dir. Restore the missing file; do not rotate the identity." }
if (!$hasStore -and ($existing -or ($secretNames -match '^KIDFLIX_ANDROID_KEYSTORE'))) { throw 'A remote identity already exists. Restore its original local key backup; refusing to generate a replacement.' }
if (!$existing -and ($secretNames -match '^KIDFLIX_ANDROID_KEYSTORE')) { throw 'Existing remote secrets without a registered fingerprint. Resolve the identity before proceeding.' }
New-Item -ItemType Directory -Path $Dir -Force | Out-Null
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
& icacls.exe $Dir '/inheritance:r' '/grant:r' ('*'+$sid+':(OI)(CI)F') '*S-1-5-18:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Unable to restrict signing directory ACL.' }
if (!$hasStore) {
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $bytes = New-Object byte[] 48; $random.GetBytes($bytes); Write-PrivateText $Pass ([Convert]::ToBase64String($bytes)) }
    finally { $random.Dispose() }
    Invoke-Keytool @('-genkeypair','-alias','kidflix','-keyalg','RSA','-keysize','3072','-validity','10000','-storetype','PKCS12','-keystore',$Store,'-storepass:file',$Pass,'-dname','CN=KidFlix, O=AngelCare, C=MA')
}
$Cert = Join-Path $Dir 'kidflix-public.der'
$Encoded = Join-Path $Dir ('temp-keystore-'+[Guid]::NewGuid().ToString('N')+'.b64')
$Payload = Join-Path $Dir ('temp-request-'+[Guid]::NewGuid().ToString('N')+'.json')
try {
    Invoke-Keytool @('-exportcert','-alias','kidflix','-keystore',$Store,'-storepass:file',$Pass,'-file',$Cert)
    $hex = (Get-FileHash $Cert -Algorithm SHA256).Hash.ToUpperInvariant()
    $fingerprint = ([regex]::Matches($hex,'..') | ForEach-Object {$_.Value}) -join ':'
    if ($existing -and $existing -ne $fingerprint) { throw 'Existing registered certificate differs. Refusing signing identity rotation.' }
    # Validate existing public associations BEFORE uploading any secret.
    $current = (Invoke-Gh @('api',"repos/$Repo/contents/${Asset}?ref=$branchRef") | Out-String | ConvertFrom-Json)
    $raw = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($current.content))
    $decoded = ConvertFrom-Json $raw
    $entries = @($decoded)
    $kidflixEntries = @($entries | Where-Object {$_.target.package_name -eq 'com.angelcare.kidflix'})
    if ($kidflixEntries.Count -gt 0 -and ($kidflixEntries.Count -ne 1 -or @($kidflixEntries[0].target.sha256_cert_fingerprints).Count -ne 1 -or $kidflixEntries[0].target.sha256_cert_fingerprints[0] -ne $fingerprint)) {
        throw 'Existing KidFlix domain association differs. Refusing rotation.'
    }
    Invoke-Gh @('variable','set','KIDFLIX_ANDROID_CERT_SHA256','--repo',$Repo,'--env',$ReleaseEnv,'--body',$fingerprint) | Out-Host
    Write-PrivateText $Encoded ([Convert]::ToBase64String([IO.File]::ReadAllBytes($Store)))
    Send-Secret 'KIDFLIX_ANDROID_KEYSTORE_B64' $Encoded
    Send-Secret 'KIDFLIX_ANDROID_KEYSTORE_PASSWORD' $Pass
    if (!$kidflixEntries.Count) {
        $entries += [pscustomobject]@{relation=@('delegate_permission/common.handle_all_urls');target=[pscustomobject]@{namespace='android_app';package_name='com.angelcare.kidflix';sha256_cert_fingerprints=@($fingerprint)}}
        $content = (ConvertTo-Json -InputObject @($entries) -Depth 20) + [Environment]::NewLine
        $path = $Asset
        $sha = $current.sha
    } else {
        # A real path change retriggers the branch push even before workflow_dispatch
        # becomes available on the default branch.
        $path = 'mobile/kidflix-android/release-authorization.json'
        $listing = (Invoke-Gh @('api',"repos/$Repo/contents/mobile/kidflix-android?ref=$branchRef") | Out-String | ConvertFrom-Json)
        $prior = @($listing | Where-Object {$_.path -eq $path})
        $sha = if ($prior.Count) {$prior[0].sha} else {$null}
        $content = ConvertTo-Json @{package='com.angelcare.kidflix';certificate=$fingerprint;authorizedAt=[DateTime]::UtcNow.ToString('o')}
    }
    $request = @{message='ci(kidflix): authorize permanent signed R1 build';branch=$Branch;content=[Convert]::ToBase64String($Utf8.GetBytes($content))}
    if ($sha) {$request.sha=$sha}
    Write-PrivateText $Payload (ConvertTo-Json $request -Depth 10)
    $commit = (Invoke-Gh @('api','--method','PUT',"repos/$Repo/contents/$path",'--input',$Payload,'--jq','.commit.sha') -join '').Trim()
    Write-Host 'KIDFLIX_PERMANENT_SIGNING_CONFIGURED=PASS'
    Write-Host "Certificate: $fingerprint"
    Write-Host "Signing trigger commit: $commit"
    Write-Host "Private signing backup: $Dir"
    Write-Host "Builds: https://github.com/$Repo/actions/workflows/build-kidflix-android.yml"
    Write-Host "Pull request: https://github.com/$Repo/pull/45"
    Write-Host 'Back up kidflix.p12 and password securely. Do not share them, delete them or commit them.'
} finally {
    Remove-Item $Encoded,$Payload -Force -ErrorAction SilentlyContinue
}
