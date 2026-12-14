#!/usr/bin/env bash
# AngelCare host-side promotion consumer. Install/enable only after the live
# rolling, routing, queue and worker compatibility acceptance in README.md.
# Uses existing root terminal / Docker login / local Coolify runtime.
set -Eeuo pipefail
umask 077
state=/var/lib/angelcare-always-on-r1
repo=ghcr.io/angelcare-morocco/angelcare-marketplace
here="$(cd -- "$(dirname -- "$0")" && pwd)"
[[ "$(id -u)" == 0 ]] || { echo ROOT_TERMINAL_REQUIRED; exit 1; }
[[ "${1:-}" == --certified ]] || { echo 'LIVE_ACCEPTANCE_REQUIRED: deploy.sh --certified [production|exact-sha]'; exit 2; }
tag="${2:-production}"
[[ "$tag" == production || "$tag" =~ ^[a-f0-9]{40}$ ]] || exit 2
mkdir -p "$state"
chmod 700 "$state"
exec 9>"$state/deploy.lock"
flock -n 9 || { echo ANOTHER_RELEASE_ACTIVE; exit 0; }

# Resolve only the existing application. Do not touch DB, worker, volumes,
# network, domains, names, credentials, or other application settings.
config() {
  docker exec coolify php artisan tinker --execute='
$a=\App\Models\Application::whereRaw("LOWER(name) = ?",["angelcare marketplace - staging"])->sole();
$s=$a->settings;
$q=\App\Models\ApplicationDeploymentQueue::where("application_id",$a->id)->whereIn("status",["queued","in_progress"])->count();
$opts=(string)$a->custom_docker_run_options;
$ok=$a->build_pack==="dockerimage" && $a->docker_registry_image_name==="ghcr.io/angelcare-morocco/angelcare-marketplace"
 && $a->destination->server->name==="localhost"
 && count($a->ports_mappings_array)===0
 && !$s->is_consistent_container_name_enabled
 && empty($s->custom_internal_name)
 && !str_contains($opts,"--ip")
 && !preg_match("/(?:^|\\s)(?:--publish|--publish-all|-p|-P|--name|--network|--net)(?:[=\\s]|$)/",$opts)
 && empty($a->pre_deployment_command) && empty($a->post_deployment_command)
 && $a->health_check_enabled && $a->health_check_type!=="cmd"
 && $a->health_check_path==="/api/health/ready"
 && (string)($a->health_check_port?:$a->ports_exposes)==="3000"
 && strtoupper((string)$a->health_check_method)==="GET"
 && (int)$a->health_check_return_code===200;
echo "AC_RELEASE|".json_encode(["uuid"=>$a->uuid,"tag"=>$a->docker_registry_image_tag,"eligible"=>$ok,"queued"=>$q]).PHP_EOL;
' | sed -n 's/^AC_RELEASE|//p'
}
cfg="$(config)"
uuid="$(python3 -c 'import json,sys; j=json.load(sys.stdin); assert j["eligible"] and j["queued"]==0, "ROLLING_NOT_CERTIFIED_OR_DEPLOYMENT_ACTIVE"; print(j["uuid"])' <<<"$cfg")"
previous_tag="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["tag"] or "latest")' <<<"$cfg")"
mapfile -t old < <(docker ps --filter "label=coolify.applicationUuid=$uuid" --format '{{.ID}}')
if (( ${#old[@]} != 1 )); then
  echo 'EXPECTED_ONE_ACTIVE_APPLICATION_CONTAINER; use host.sh audit and restore existing service first'
  exit 1
fi
old_id="${old[0]}"
[[ "$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$old_id")" == healthy ]] || { echo EXISTING_APPLICATION_NOT_HEALTHY; exit 1; }
old_image="$(docker inspect --format '{{.Image}}' "$old_id")"
old_revision="$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$old_image")"
[[ "$old_revision" =~ ^[a-f0-9]{40}$ ]] || { echo ACTIVE_RELEASE_IDENTITY_MISSING; exit 1; }
# Check real requests before admitting a new deployment.
curl -fsSL --max-time 15 https://angelcarehub.com/ >/dev/null
curl -fsSL --max-time 15 https://my.angelcarehub.com/angelcare-marketplace/fr >/dev/null
# Pre-pull and resolve exact immutable SHA. No active container is stopped.
bash "$here/host.sh" prepare "$tag"
revision="$(sed -n 's/^REVISION=//p' "$state/prepared.env")"
image_id="$(sed -n 's/^IMAGE_ID=//p' "$state/prepared.env")"
[[ "$revision" =~ ^[a-f0-9]{40}$ && "$image_id" =~ ^sha256:[a-f0-9]{64}$ ]]
[[ "$(docker image inspect --format '{{.Id}}' "$repo:$revision")" == "$image_id" ]]
if [[ "$old_image" == "$image_id" ]]; then echo "ALREADY_DEPLOYED=$revision"; exit 0; fi
# Persist prior immutable identity, not just a mutable tag.
printf 'PREVIOUS_REVISION=%s\nPREVIOUS_IMAGE_ID=%s\nPREVIOUS_TAG=%s\n' "$old_revision" "$old_image" "$previous_tag" >"$state/previous.env"
# Refuse if another actor modified the application while we were pulling.
[[ "$(config)" == "$cfg" ]] || { echo APPLICATION_CHANGED_DURING_PULL; exit 1; }
[[ "$(docker inspect --format '{{.State.Running}}' "$old_id")" == true ]]
# v4.7.10 normal Docker Image deployment resolves the configured image tag;
# use the immutable revision, not a moving production alias, and native queue.
receipt="$(docker exec -e AC_UUID="$uuid" -e AC_OLD_TAG="$previous_tag" -e AC_REVISION="$revision" coolify php artisan tinker --execute='
$a=\App\Models\Application::where("uuid",getenv("AC_UUID"))->sole();
if (($a->docker_registry_image_tag ?: "latest")!==getenv("AC_OLD_TAG")) throw new \RuntimeException("TAG_CHANGED");
if (\App\Models\ApplicationDeploymentQueue::where("application_id",$a->id)->whereIn("status",["queued","in_progress"])->exists()) throw new \RuntimeException("QUEUE_BUSY");
$rev=getenv("AC_REVISION");
if (!preg_match("/^[a-f0-9]{40}$/",$rev)) throw new \RuntimeException("INVALID_REVISION");
$prior=$a->docker_registry_image_tag;
$a->docker_registry_image_tag=$rev;
$a->save();
$id=strtolower(\Illuminate\Support\Str::random(24));
$r=queue_application_deployment(application:$a,deployment_uuid:$id,commit:$rev,force_rebuild:false);
if (($r["status"]??null)!=="queued") {
 if (!\App\Models\ApplicationDeploymentQueue::where("application_id",$a->id)->whereIn("status",["queued","in_progress"])->exists()) { $a->docker_registry_image_tag=$prior; $a->save(); }
 throw new \RuntimeException("NATIVE_QUEUE_REJECTED");
}
echo "AC_QUEUED|".$r["deployment_uuid"].PHP_EOL;
' | sed -n 's/^AC_QUEUED|//p')"
[[ "$receipt" =~ ^[a-z0-9]{24}$ ]] || { echo QUEUE_RECEIPT_UNCONFIRMED; exit 1; }
printf '%s\n' "$receipt" >"$state/deployment-uuid"
echo "DEPLOYMENT_UUID=$receipt"
# Hold the deployment lock through native completion; never stop containers.
# Record public availability during deployment. An HTTP failure is an acceptance failure.
failures=0
end=$((SECONDS+3600))
status=unknown
while (( SECONDS < end )); do
  status="$(docker exec -e AC_DEPLOYMENT="$receipt" coolify php artisan tinker --execute='
$q=\App\Models\ApplicationDeploymentQueue::where("deployment_uuid",getenv("AC_DEPLOYMENT"))->sole();
echo "AC_STATUS|".$q->status.PHP_EOL;
' | sed -n 's/^AC_STATUS|//p')"
  for url in https://angelcarehub.com/ https://my.angelcarehub.com/angelcare-marketplace/fr; do
    code="$(curl -sS -L --max-redirs 5 --connect-timeout 4 --max-time 12 -o /dev/null -w '%{http_code}' "$url" 2>/dev/null)" || code=000
    printf '%s %s %s\n' "$(date -Is)" "$code" "$url"
    [[ "$code" == 200 ]] || failures=$((failures+1))
  done
  case "$status" in finished|failed|cancelled-by-user|skipped) break;; queued|in_progress) sleep 5;; *) echo NATIVE_STATUS_UNCONFIRMED; exit 1;; esac
done
echo "DEPLOYMENT_STATUS=$status PUBLIC_PROBE_FAILURES=$failures"
if [[ "$status" != finished || "$failures" != 0 ]]; then
  echo 'RELEASE_ACCEPTANCE_FAILED: inspect native logs and use retained previous immutable revision for certified rollback. No DB rollback or forced stop.'
  exit 1
fi
mapfile -t current < <(docker ps --filter "label=coolify.applicationUuid=$uuid" --format '{{.ID}}')
(( ${#current[@]} == 1 )) || { echo FINAL_CONTAINER_COUNT_NOT_VERIFIED; exit 1; }
[[ "$(docker inspect --format '{{.Image}}' "${current[0]}")" == "$image_id" ]]
[[ "$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "${current[0]}")" == healthy ]]
actual="$(curl -fsSL --max-time 15 https://my.angelcarehub.com/api/health/live | python3 -c 'import json,sys; print(json.load(sys.stdin).get("revision",""))')"
[[ "$actual" == "$revision" ]] || { echo PUBLIC_REVISION_NOT_VERIFIED; exit 1; }
printf 'REVISION=%s\nIMAGE_ID=%s\nDEPLOYMENT_UUID=%s\n' "$revision" "$image_id" "$receipt" >"$state/last-success.env"
echo "ANGELCARE_ALWAYS_ON_RELEASE=PASS REVISION=$revision"
