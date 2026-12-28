#!/usr/bin/env bash
set -euo pipefail

case "${1:-}" in
  legacy) channel=production variant= ;;
  irn) channel=irn-production variant=irn ;;
  *)
    echo "usage: npm run update -- --message \"...\"  or  npm run update:irn -- --message \"...\"" >&2
    exit 1
    ;;
esac
shift

message=
for ((i = 1; i < $#; i++)); do
  if [[ "${!i}" == --message ]]; then
    next=$((i + 1))
    message="${!next}"
  fi
done

if ! git diff --quiet HEAD -- src assets locales modules index.ts app.json app.config.js package.json; then
  echo "Commit or stash your changes first: eas update bundles the working tree." >&2
  exit 1
fi

rm -rf dist
APP_VARIANT=$variant eas update --channel "$channel" --environment production "$@"
set -a
. ./.env
set +a
npx posthog-cli hermes upload --directory dist --skip-on-conflict
gh workflow run whatsapp.yml -f command=announce -f message="*Oppdatering sendt* ($channel)
$message"
