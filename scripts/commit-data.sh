#!/usr/bin/env bash
# Used by the scheduled workflows: commit data/ only if something in it changed, then push.
# Writes changed=true|false to the step outputs.
set -euo pipefail
msg="${1:-Update data}"
if [ -z "$(git status --porcelain -- data/)" ]; then
  echo "No data changes."
  echo "changed=false" >> "$GITHUB_OUTPUT"
  exit 0
fi
git add data/
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -q -m "$msg"
for attempt in 1 2 3; do
  if git push -q origin HEAD:main; then
    echo "changed=true" >> "$GITHUB_OUTPUT"
    exit 0
  fi
  echo "Push rejected (attempt $attempt); merging the newer main and retrying."
  git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" pull -q --no-rebase --no-edit origin main
done
echo "Could not push the data commit." >&2
exit 1
