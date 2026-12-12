#!/usr/bin/env bash
# Deploy this static site to GitHub Pages.
# Usage:  ./deploy.sh <GITHUB_FINE_GRAINED_TOKEN> [repo-name]
#
# The token needs:  Repository creation  +  Read&Write on "Pages" and "Contents"
# for the account. A fine-grained token scoped to a single repo is enough.
# You can revoke it right after the run.
set -e
TOKEN="$1"
REPO="${2:-us-states-learner}"

if [ -z "$TOKEN" ]; then echo "Missing token. Usage: ./deploy.sh <TOKEN> [repo]"; exit 1; fi

API="https://api.github.com"
AUTH="Authorization: Bearer $TOKEN"
USER=$(curl -s -H "$AUTH" "$API/user" | python3 -c 'import sys,json;print(json.load(sys.stdin)["login"])')
echo "Authenticated as: $USER"

# 1) create repo (ignore if it already exists)
curl -s -o /dev/null -w "create repo: %{http_code}\n" -X POST -H "$AUTH" -H "Accept: application/vnd.github+json" \
  "$API/user/repos" -d "{\"name\":\"$REPO\",\"private\":false,\"auto_init\":false}" || true

# 2) push
git remote remove origin 2>/dev/null || true
git remote add origin "https://$USER:$TOKEN@github.com/$USER/$REPO.git"
git branch -M main
git push -u origin main -f

# 3) enable GitHub Pages (ignore if already enabled)
curl -s -o /dev/null -w "enable pages: %{http_code}\n" -X POST -H "$AUTH" -H "Accept: application/vnd.github+json" \
  "$API/repos/$USER/$REPO/pages" -d '{"source":{"branch":"main","path":"/"}}' || true

echo
echo "Done! Your site will be live at:"
echo "  https://$USER.github.io/$REPO/"
echo "(GitHub builds Pages in ~1 minute. Hard-refresh if you see a 404 first.)"
