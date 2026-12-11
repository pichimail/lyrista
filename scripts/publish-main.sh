#!/usr/bin/env bash
# Run from the extracted package. Never reset or overwrite your existing checkout.
set -Eeuo pipefail
SOURCE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="https://github.com/pichimail/lyrista.git"
EXPECTED="503526b42f313ec8b50d4b79dc91ca51bcdd2cce"
if [ -d /opt/homebrew/opt/node@24/bin ]; then export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; fi
command -v git >/dev/null; command -v node >/dev/null; command -v npm >/dev/null; command -v rsync >/dev/null
node -v
WORK="$(mktemp -d "${TMPDIR:-/tmp}/lyrista-publish.XXXXXX")"
echo "Fresh checkout: $WORK/repo"
trap 'echo "Publish stopped. Your existing checkout is untouched; inspect $WORK/repo." >&2' ERR
git clone --branch main --single-branch "$REPO" "$WORK/repo"
cd "$WORK/repo"
HEAD_SHA="$(git rev-parse HEAD)"
if [ "$HEAD_SHA" != "$EXPECTED" ]; then echo "Remote main changed since audit ($HEAD_SHA). Review and integrate the package without overwriting newer changes." >&2; exit 1; fi
# Replace frontend and backend directories with the audited package; preserve unrelated repository files.
rsync -a --delete "$SOURCE/src/" src/
rsync -a --delete "$SOURCE/worker/" worker/
rsync -a --delete "$SOURCE/content/" content/
# Preserve any original JPEGs added to public; overwrite only supplied assets.
rsync -a "$SOURCE/public/" public/
rsync -a --exclude='.git/' --exclude='node_modules/' --exclude='.next/' --exclude='.env' --exclude='src/' --exclude='worker/' --exclude='content/' --exclude='public/' "$SOURCE/" ./
# Use the selected Node interpreter rather than the broken Homebrew npx binary.
NPM="$(command -v npm)"
node "$NPM" install --package-lock-only --no-audit --no-fund
node "$NPM" ci --no-audit --no-fund
export LYRISTA_BROWSER_PREVIEW=1 NEXT_PUBLIC_SITE_URL=https://lyrista-lime.vercel.app NEXT_TELEMETRY_DISABLED=1
node "$NPM" run typecheck
node "$NPM" run build
node scripts/test-browser-midi.cjs
git add -A
git diff --cached --check
if git diff --cached --quiet; then echo 'No source changes'; exit 0; fi
git commit -m 'Integrate original advanced frontend with hardened CPU backend and browser MIDI'
git push origin HEAD:main
printf '\nPushed %s\nVercel: https://vercel.com/pichimails-projects/lyrista\nLive: https://lyrista-lime.vercel.app\n' "$(git rev-parse HEAD)"
