#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

# without its own .git, the commands below would act on the source repo instead
if [[ ! -e .dist/.git ]]; then
  rm -rf .dist
  git clone root@enby.town:/srv/www/char.lt/public .dist
fi

git -C .dist fetch origin
git -C .dist reset --hard origin/main
avril task build

git -C .dist add -A
if git -C .dist diff --cached --quiet; then
  echo "nothing to deploy"
  exit
fi
git -C .dist commit -m "Deploy: $(date)"
git -C .dist push origin main
