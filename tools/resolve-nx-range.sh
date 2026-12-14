#!/bin/bash
# Resolves valid NX_BASE and NX_HEAD git refs for Nx affected and security scans.
# Handles GitHub pull_request/push refs, zero-SHA fallbacks, shallow clones,
# and force-pushed / missing base SHAs.
# Intended to be sourced (sets and exports NX_BASE, NX_HEAD, NX_FALLBACK_ALL).

_is_valid_nx_base() {
  local ref="$1"
  [ -n "$ref" ] \
    && git cat-file -e "${ref}^{commit}" 2>/dev/null \
    && git merge-base "$ref" "$NX_HEAD" >/dev/null 2>&1
}

_resolve_nx_range() {
  local zero_sha="0000000000000000000000000000000000000000"
  local candidate=""
  local target_branch="${GITHUB_BASE_REF:-${CI_MERGE_REQUEST_TARGET_BRANCH_NAME:-}}"
  local is_pr="0"
  NX_HEAD="HEAD"
  NX_FALLBACK_ALL="0"

  if [ "${GITHUB_EVENT_NAME:-}" = "pull_request" ] || [ "${GITHUB_EVENT_NAME:-}" = "pull_request_target" ] || [ "${CI_PIPELINE_SOURCE:-}" = "merge_request_event" ]; then
    is_pr="1"
  fi

  if [ "$is_pr" = "1" ] && [ -n "${GITHUB_BASE_SHA:-${CI_MERGE_REQUEST_DIFF_BASE_SHA:-}}" ]; then
    candidate="${GITHUB_BASE_SHA:-${CI_MERGE_REQUEST_DIFF_BASE_SHA:-}}"
  elif [ -n "${GITHUB_EVENT_BEFORE:-${CI_COMMIT_BEFORE_SHA:-}}" ] && [ "${GITHUB_EVENT_BEFORE:-${CI_COMMIT_BEFORE_SHA:-}}" != "$zero_sha" ]; then
    candidate="${GITHUB_EVENT_BEFORE:-${CI_COMMIT_BEFORE_SHA:-}}"
  elif [ "$is_pr" = "1" ] && [ -n "$target_branch" ] && git rev-parse --verify "origin/${target_branch}" >/dev/null 2>&1; then
    candidate=$(git merge-base "origin/${target_branch}" "$NX_HEAD" 2>/dev/null || true)
  elif git rev-parse --verify HEAD~1 >/dev/null 2>&1; then
    candidate="HEAD~1"
  fi

  if [ -n "$candidate" ] && ! _is_valid_nx_base "$candidate"; then
    echo "NX_BASE candidate ($candidate) not directly reachable; attempting shallow fetch..."
    git fetch --no-tags --depth=200 origin "$candidate" 2>/dev/null || true
    if ! _is_valid_nx_base "$candidate" && [ -n "$target_branch" ]; then
      git fetch --no-tags --depth=200 origin "$target_branch" 2>/dev/null || true
    fi
    if ! _is_valid_nx_base "$candidate" && [ "$(git rev-parse --is-shallow-repository 2>/dev/null || echo false)" = "true" ]; then
      git fetch --no-tags --unshallow origin 2>/dev/null || true
      if ! _is_valid_nx_base "$candidate" && [ -n "$target_branch" ]; then
        git fetch --no-tags --unshallow origin "$target_branch" 2>/dev/null || true
      fi
    fi
  fi

  if [ -n "$candidate" ] && _is_valid_nx_base "$candidate"; then
    NX_BASE="$candidate"
  elif [ "$is_pr" = "1" ] && [ -n "$target_branch" ]; then
    echo "NX_BASE candidate invalid; computing merge-base with ${target_branch}..."
    local target_ref=""
    if git fetch --no-tags --depth=200 origin "$target_branch" 2>/dev/null; then
      target_ref="FETCH_HEAD"
    elif git rev-parse --verify "origin/${target_branch}" >/dev/null 2>&1; then
      target_ref="origin/${target_branch}"
    fi
    local mb=""
    if [ -n "$target_ref" ]; then
      mb=$(git merge-base "$target_ref" "$NX_HEAD" 2>/dev/null || true)
    fi
    if [ -n "$mb" ] && _is_valid_nx_base "$mb"; then
      NX_BASE="$mb"
    elif git rev-parse --verify HEAD~1 >/dev/null 2>&1; then
      NX_BASE="HEAD~1"
    else
      NX_BASE=""
      NX_FALLBACK_ALL="1"
    fi
  elif git rev-parse --verify HEAD~1 >/dev/null 2>&1; then
    echo "NX_BASE candidate (${candidate:-empty}) invalid; falling back to HEAD~1."
    NX_BASE="HEAD~1"
  else
    echo "Unable to determine valid NX_BASE; falling back to full workspace run."
    NX_BASE=""
    NX_FALLBACK_ALL="1"
  fi

  export NX_BASE NX_HEAD NX_FALLBACK_ALL
}

_resolve_nx_range
unset -f _resolve_nx_range _is_valid_nx_base 2>/dev/null || true
