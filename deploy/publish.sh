#!/usr/bin/env bash
set -euo pipefail
revision=${SSH_ORIGINAL_COMMAND:-${1:-}}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || { echo 'Expected a full master commit SHA' >&2; exit 2; }
state=/srv/vmesteradio-production
repo="$state/source.git"
upstream=https://github.com/Megapolis-Media/2026-11-18-VMESTERADIO-SITE.git
release="$state/app-releases/$revision"
test -s "$state/app.env"
exec 9>"$state/app-publish.lock"
flock -w 120 9
git --git-dir="$repo" fetch --no-tags "$upstream" refs/heads/master
test "$(git --git-dir="$repo" rev-parse FETCH_HEAD)" = "$revision"
mkdir -p "$release"
git --git-dir="$repo" archive "$revision" | tar -x -C "$release"
cd "$release"
# The approved editorial files are provisioned on the host outside public Git.
content="$state/editorial/93"
(cd "$content" && sha256sum --strict -c "$release/deploy/server-content.sha256")
while read -r digest file; do
  install -D -m 0644 "$content/$file" "$release/public/$file"
done < "$release/deploy/server-content.sha256"
export VMESTERADIO_REVISION="$revision"
compose() { docker compose --project-name vmesteradio --env-file "$state/app.env" "$@"; }
previous="$(cat "$state/app-current" 2>/dev/null || true)"
compose build --pull
compose run --rm --no-deps web node scripts/backup.mjs "/data/backups/pre-$revision.sqlite" --if-exists
if ! compose up -d --no-build --wait --wait-timeout 90 || ! curl --fail --silent --max-time 10 http://127.0.0.1:18174/api/config >/dev/null; then
  if [[ "$previous" =~ ^[0-9a-f]{40}$ ]]; then
    export VMESTERADIO_REVISION="$previous"
    docker compose --project-name vmesteradio --env-file "$state/app.env" -f "$state/app-releases/$previous/compose.yaml" up -d --no-build
  fi
  echo 'Application verification failed.' >&2
  exit 1
fi
printf '%s\n' "$revision" > "$state/app-current"
printf 'Application revision %s is ready on port 18174\n' "$revision"
