#!/usr/bin/env bash
set -euo pipefail
export GITHUB_REPOSITORY=michalica/researchfold GITHUB_EVENT_NAME=push
export GITHUB_ACTOR=michalica GITHUB_ACTOR_ID=16046334 GITHUB_TRIGGERING_ACTOR=michalica
export GITHUB_REF=refs/heads/staging GITHUB_SHA=abc RF_TARGET=staging
gh() {
  case "$*" in
    *git/ref/*) echo "${HEAD_RESULT-abc}" ;;
    *collaborators*) echo "${WRITERS-16046334}" ;;
    *) return 1 ;;
  esac
}
export -f gh
check() { bash scripts/check-release.sh; }
deny() { if env "$@" bash scripts/check-release.sh >/dev/null 2>&1; then echo 'Expected refusal'; exit 1; fi; }
check
env RF_TARGET=production GITHUB_REF=refs/heads/main bash scripts/check-release.sh
deny RF_TARGET=production
deny GITHUB_REF=refs/heads/main
deny GITHUB_REF=refs/heads/topic
deny GITHUB_REPOSITORY=someone/researchfold
deny GITHUB_EVENT_NAME=pull_request
deny GITHUB_ACTOR=someone
deny GITHUB_ACTOR_ID=42
deny GITHUB_TRIGGERING_ACTOR=someone
deny WRITERS=$'16046334\n42'
deny WRITERS=''
deny HEAD_RESULT=def
echo 'Release authorization tests passed'
