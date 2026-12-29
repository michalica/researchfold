#!/usr/bin/env bash
set -euo pipefail
[[ "$GITHUB_REPOSITORY" == michalica/researchfold && "$GITHUB_EVENT_NAME" == push ]] || exit 1
[[ "$GITHUB_ACTOR_ID" == 16046334 && "$GITHUB_ACTOR" == michalica && "$GITHUB_TRIGGERING_ACTOR" == michalica ]] || exit 1
case "$GITHUB_REF" in
  refs/heads/main) target=production ;;
  refs/heads/staging) target=staging ;;
  *) exit 1 ;;
esac
[[ "${RF_TARGET-$target}" == "$target" ]] || exit 1
repo="repos/$GITHUB_REPOSITORY"
head=$(gh api "$repo/git/ref/${GITHUB_REF#refs/}" --jq .object.sha)
[[ "$head" == "$GITHUB_SHA" ]] || { echo "Refusing to release a stale revision"; exit 1; }
writers=$(gh api --paginate "$repo/collaborators?per_page=100" --jq '.[] | select(.permissions.push != false) | .id')
[[ "$writers" == 16046334 ]] || { echo "Cannot confirm owner as sole writer. Review repository access."; exit 1; }
echo "Verified owner-only write access and current $target revision."
