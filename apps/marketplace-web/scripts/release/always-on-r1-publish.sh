#!/usr/bin/env bash
set -Eeuo pipefail
: "${IMAGE:?}" "${TARGET_SHA:?}" "${RUNNER_TEMP:?}" "${GITHUB_REF_NAME:?}" "${GITHUB_SHA:?}"
[[ "$IMAGE" == ghcr.io/angelcare-morocco/angelcare-marketplace && "$TARGET_SHA" =~ ^[a-f0-9]{40}$ ]]
out="$RUNNER_TEMP/angelcare-release-evidence"
mkdir -p "$out"
ref="$IMAGE:$TARGET_SHA"
push_retry() {
  local image="$1" n
  for n in 1 2 3; do
    docker push "$image" && return 0
    [[ "$n" == 3 ]] || sleep "$((n*10))"
  done
  return 1
}
digest_of() {
  local result
  result="$(docker buildx imagetools inspect "$1" | awk '$1=="Digest:" {print $2; exit}')"
  [[ "$result" =~ ^sha256:[a-f0-9]{64}$ ]] || return 1
  printf '%s\n' "$result"
}
push_retry "$ref"
digest="$(digest_of "$ref")"
docker buildx imagetools inspect "$IMAGE@$digest" >/dev/null
printf 'REVISION=%s\nIMMUTABLE_REF=%s@%s\n' "$TARGET_SHA" "$IMAGE" "$digest" | tee "$out/deployment-manifest.txt"
echo IMMUTABLE_IMAGE_PUSH=PASS
# Existing builds keep working as before. Canonical alias activation is deliberately opt-in.
if [[ "${ALWAYS_ON_ENABLED:-}" != true || "$GITHUB_REF_NAME" != release/angelcare-marketplace-final-20261209 || "$TARGET_SHA" != "$GITHUB_SHA" ]]; then
  echo 'PRODUCTION_PROMOTION=DISABLED_OR_NONCANONICAL' | tee -a "$out/deployment-manifest.txt"
  exit 0
fi
[[ "${APPROVED_WORKER_SOURCE:-}" =~ ^[a-f0-9]{40}$ ]] || { echo WORKER_COMPATIBILITY_BASELINE_REQUIRED; exit 1; }
git cat-file -e "$APPROVED_WORKER_SOURCE^{commit}"
# Any change in the paired robot, supply API, migrations or dependency lock requires renewed paired-release certification.
git diff --quiet "$APPROVED_WORKER_SOURCE" "$TARGET_SHA" -- \
  apps/marketplace-web/workers/jobkix-robot \
  apps/marketplace-web/workers/jobkix-supply \
  apps/marketplace-web/deployment/jobkix-robot \
  apps/marketplace-web/angelcare-marketplace/jobkix \
  apps/marketplace-web/app/api/jobkix \
  apps/marketplace-web/supabase \
  apps/marketplace-web/package.json \
  apps/marketplace-web/package-lock.json \
  .github/workflows/jobkix-supply-robot-r1.yml || { echo WORKER_PAIR_RECERTIFICATION_REQUIRED; exit 1; }
[[ "${MAX_IMAGE_BYTES:-}" =~ ^[1-9][0-9]{8,11}$ ]] || { echo IMAGE_SIZE_BUDGET_REQUIRED; exit 1; }
bytes="$(docker image inspect --format '{{.Size}}' "$ref")"
(( bytes <= MAX_IMAGE_BYTES )) || { echo "IMAGE_SIZE_BUDGET_EXCEEDED=$bytes"; exit 1; }
assert_tip() {
  local tip
  tip="$(git ls-remote origin refs/heads/release/angelcare-marketplace-final-20261209 | cut -f1)"
  [[ "$tip" == "$TARGET_SHA" ]] || { echo STALE_RELEASE_NOT_PROMOTED; exit 1; }
}
# production is authoritative; update it only after latest is successfully verified.
for alias in latest production; do
  assert_tip
  docker tag "$ref" "$IMAGE:$alias"
  push_retry "$IMAGE:$alias"
  [[ "$(digest_of "$IMAGE:$alias")" == "$digest" ]] || { echo "ALIAS_DIGEST_MISMATCH=$alias"; exit 1; }
done
printf 'PRODUCTION_PROMOTION=PASS\nWORKER_COMPATIBILITY_BASELINE=%s\nSIZE_BYTES=%s\n' "$APPROVED_WORKER_SOURCE" "$bytes" | tee -a "$out/deployment-manifest.txt"
# No direct Coolify webhook: the host must pre-pull and prove rolling eligibility first.
