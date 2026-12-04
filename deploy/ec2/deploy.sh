#!/usr/bin/env bash
# Deploys one worker image on this host: verify signature → render secrets → migrate → restart → health check,
# rolling back to the previous image if the new one does not become healthy.
# Usage: deploy.sh <staging|production> <ghcr.io/owner/repo/worker@sha256:...>
set -euo pipefail

ENV_NAME=${1:?environment}
IMAGE=${2:?image digest reference}
REPO=${GITHUB_REPOSITORY:?owner/repo, for signature verification}
DIR=$(cd "$(dirname "$0")" && pwd)
STATE=/etc/pipeline
compose() { docker compose -f "$DIR/compose.yml" "$@"; }

[[ "$ENV_NAME" =~ ^(staging|production)$ ]] || { echo "bad environment: $ENV_NAME" >&2; exit 64; }
[[ "$IMAGE" == *@sha256:* ]] || { echo "deploy by digest only, got: $IMAGE" >&2; exit 64; }

echo "→ verifying signature"
cosign verify "$IMAGE" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --certificate-identity-regexp "^https://github.com/${REPO}/\.github/workflows/worker-image\.yml@" >/dev/null

echo "→ rendering env from SSM /pipeline/${ENV_NAME}/{worker,migrate}/"
install -d -m 700 "$STATE"
render() { # each parameter's last path segment is the variable name
  aws ssm get-parameters-by-path --path "/pipeline/${ENV_NAME}/$1/" --recursive --with-decryption \
    --query 'Parameters[].[Name,Value]' --output text |
    while IFS=$'\t' read -r name value; do printf '%s=%s\n' "${name##*/}" "$value"; done >"$STATE/$1.env.tmp"
  chmod 600 "$STATE/$1.env.tmp" && mv "$STATE/$1.env.tmp" "$STATE/$1.env"
}
render worker
render migrate

PREVIOUS=$(cat "$STATE/current-image" 2>/dev/null || true)
export WORKER_IMAGE=$IMAGE

echo "→ migrating"
compose pull --quiet
compose run --rm migrate

echo "→ starting $IMAGE"
compose up -d --no-deps worker

healthy() {
  for _ in $(seq 1 30); do # up to ~90s; the HEALTHCHECK start period is 30s
    status=$(docker inspect --format '{{.State.Health.Status}}' "$(compose ps -q worker)" 2>/dev/null || echo none)
    [[ "$status" == healthy ]] && return 0
    sleep 3
  done
  return 1
}

if healthy; then
  echo "$IMAGE" >"$STATE/current-image"
  echo "✓ deployed $IMAGE"
  exit 0
fi

echo "✗ worker did not become healthy" >&2
compose logs --tail 50 worker >&2 || true
if [[ -n "$PREVIOUS" ]]; then
  echo "↩ rolling back to $PREVIOUS" >&2
  WORKER_IMAGE=$PREVIOUS compose up -d --no-deps worker
  WORKER_IMAGE=$PREVIOUS healthy && echo "rolled back" >&2 || echo "rollback is unhealthy too: page someone" >&2
fi
exit 1
