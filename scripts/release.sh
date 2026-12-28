#!/usr/bin/env bash
set -euo pipefail

if [[ $(git branch --show-current) != main || -n $(git status --porcelain) ]]; then
  echo "Release from a clean main checkout." >&2
  exit 1
fi

commit=$(git rev-parse HEAD)
for remote in origin forgejo; do
  head=$(git ls-remote --exit-code "$remote" refs/heads/main | cut -f1)
  if [[ "$head" != "$commit" ]]; then
    echo "$remote/main differs from HEAD. Sync main before releasing." >&2
    exit 1
  fi
done

tag=$(date -u +deploy-%Y%m%dT%H%M%SZ)
git tag -a "$tag" "$commit" -m "Deploy splatterboard.app at $commit"
for remote in origin forgejo; do
  git push "$remote" "refs/tags/$tag"
done
echo "Follow $tag at https://forgejo.landey.club/steve/smalldraw/actions"
