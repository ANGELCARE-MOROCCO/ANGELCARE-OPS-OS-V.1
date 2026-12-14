#!/usr/bin/env bash
# Run on angelcare-coolify as root. No credentials are printed or requested.
set -Eeuo pipefail
repo=ghcr.io/angelcare-morocco/angelcare-marketplace
app_name='ANGELCARE MARKETPLACE - STAGING'
mode="${1:-audit}"
state=/var/lib/angelcare-always-on-r1
[[ "$(id -u)" == 0 ]] || { echo RUN_IN_EXISTING_COOLIFY_ROOT_TERMINAL; exit 1; }
case "$mode" in audit|prepare|observe) ;; *) echo 'Usage: always-on-r1-host.sh audit | prepare [sha|production] | observe [seconds]'; exit 2;; esac
if [[ "$mode" == observe ]]; then
  seconds="${2:-300}"
  [[ "$seconds" =~ ^[1-9][0-9]{0,4}$ ]] || exit 2
  end=$((SECONDS+seconds)); failures=0; samples=0
  while (( SECONDS < end )); do
    for url in https://angelcarehub.com/ https://angelcarehub.com/robots.txt https://angelcarehub.com/sitemap.xml https://my.angelcarehub.com/angelcare-marketplace/fr https://my.angelcarehub.com/kidflix/en; do
      code="$(curl -sS -L --max-redirs 5 --connect-timeout 4 --max-time 12 -o /dev/null -w '%{http_code}' "$url" 2>/dev/null)" || code=000
      printf '%s %s %s\n' "$(date -Is)" "$code" "$url"
      samples=$((samples+1)); [[ "$code" == 200 ]] || failures=$((failures+1))
    done
    sleep 2
  done
  echo "AVAILABILITY_SAMPLES=$samples FAILURES=$failures"
  (( samples > 0 && failures == 0 ))
  exit
fi
# Print only explicit non-secret settings, never environment values or custom labels/options.
info="$(docker exec coolify php artisan tinker --execute='
$a=\App\Models\Application::whereRaw("LOWER(name) = ?",["angelcare marketplace - staging"])->sole();
$s=$a->settings;
$av=$a->getAttributes(); $sv=$s ? $s->getAttributes() : [];
$o=(string)$a->custom_docker_run_options;
echo "AC_R1|".json_encode([
"uuid"=>$a->uuid,"image"=>$a->docker_registry_image_name,"tag"=>$a->docker_registry_image_tag,
"build_pack"=>$a->build_pack,"fqdn"=>$a->fqdn,"ports_exposes"=>$a->ports_exposes,"ports_mappings"=>$a->ports_mappings,
"consistent_name"=>array_key_exists("is_consistent_container_name_enabled",$sv)?(bool)$s->is_consistent_container_name_enabled:null,
"custom_name"=>!empty($sv["custom_internal_name"])||!empty($av["custom_internal_name"]),
"custom_options_present"=>trim($o)!=="",
"custom_ip_or_port"=>preg_match("/(?:^|\\s)(?:--ip6?|--publish|--publish-all|-p|-P|--name|--network|--net)(?:[=\\s]|$)/",$o)===1,
"pre_post_commands"=>!empty($a->pre_deployment_command)||!empty($a->post_deployment_command),
"health_enabled"=>(bool)$a->health_check_enabled,"health_path"=>$a->health_check_path,
"health_port"=>$a->health_check_port,"health_interval"=>$a->health_check_interval,
"health_retries"=>$a->health_check_retries,
"stop_grace_period"=>$sv["stop_grace_period"]??null,"drain_seconds"=>$sv["rolling_update_drain_seconds"]??null
],JSON_UNESCAPED_SLASHES).PHP_EOL;
' | sed -n 's/^AC_R1|//p')"
[[ -n "$info" ]] || { echo COOLIFY_APPLICATION_RESOLUTION_FAILED; exit 1; }
printf '%s\n' "$info" | python3 -m json.tool
uuid="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["uuid"])' <<< "$info")"
echo '===== RUNNING MARKETPLACE CONTAINERS ====='
docker ps -a --filter "name=$uuid" --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'
echo '===== JOBKIX WORKER ====='
docker ps --filter name=jobkix-supply-robot --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'
echo '===== STORAGE HEADROOM ====='
df -h /var/lib/containerd
echo '===== CLEANUP TIMERS ====='
systemctl list-timers --all --no-pager | grep -Ei 'angelcare|dell|docker|prune' || true
echo '===== PUBLIC ROUTES ====='
for url in https://angelcarehub.com/ https://angelcarehub.com/robots.txt https://angelcarehub.com/sitemap.xml https://angelcarehub.com/ads.txt https://my.angelcarehub.com/angelcare-marketplace/fr https://my.angelcarehub.com/.well-known/assetlinks.json; do
  code="$(curl -sS -L --max-redirs 5 --max-time 15 -o /dev/null -w '%{http_code}' "$url" 2>/dev/null)" || code=000
  printf '%s %s\n' "$code" "$url"
done
if [[ "$mode" == audit ]]; then
  echo 'AUDIT_COMPLETE (read-only; no rolling guarantee)'
  exit 0
fi
tag="${2:-production}"
[[ "$tag" == production || "$tag" =~ ^[a-f0-9]{40}$ ]] || { echo INVALID_IMAGE_TAG; exit 2; }
mkdir -p "$state"; chmod 700 "$state"
exec 9>"$state/prepare.lock"
flock -n 9 || { echo ANOTHER_PREPARATION_RUNNING; exit 1; }
echo "PREPULL=$repo:$tag"
docker pull "$repo:$tag"
revision="$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$repo:$tag")"
[[ "$revision" =~ ^[a-f0-9]{40}$ ]] || { echo IMAGE_REVISION_MISSING; exit 1; }
if [[ "$tag" != production ]]; then [[ "$revision" == "$tag" ]]; fi
digest="$(docker image inspect --format '{{.Id}}' "$repo:$tag")"
if [[ "$tag" == production ]]; then
  docker pull "$repo:$revision"
  [[ "$(docker image inspect --format '{{.Id}}' "$repo:$revision")" == "$digest" ]] || { echo IMMUTABLE_ID_MISMATCH; exit 1; }
fi
printf 'REVISION=%s\nIMAGE_ID=%s\n' "$revision" "$digest" > "$state/prepared.env"
echo "IMAGE_PREPARED=$revision"
echo 'No container stopped, no deployment queued, no settings changed. Use certified native rolling deployment only.'
