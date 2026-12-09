#!/usr/bin/env bash
# Build round N and publish dist/ to the gh-pages branch of adnan-rx/demo-vendor.
#   ./deploy.sh        # round 1
#   ./deploy.sh 2      # round 2
# Uses only the adnan-rx gh account (its token is passed per command; gh's
# active account and global git config are left untouched).
set -euo pipefail

ROUND="${1:-1}"
ACCOUNT="adnan-rx"
REPO="adnan-rx/demo-vendor"
BASE_URL="https://adnan-rx.github.io/demo-vendor"

cd "$(dirname "$0")"
node build.mjs --base-url "$BASE_URL" --round "$ROUND"

TOKEN="$(gh auth token --user "$ACCOUNT")"
HELPER="!f() { echo username=$ACCOUNT; echo password=$TOKEN; }; f"

cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$ACCOUNT" -c user.email="$ACCOUNT@users.noreply.github.com" \
  commit -q -m "Deploy round $ROUND"
git -c credential.helper= -c credential.helper="$HELPER" \
  push -q --force "https://github.com/$REPO.git" gh-pages
rm -rf .git

echo "Pushed round $ROUND. Live in 1–2 minutes at $BASE_URL/"
