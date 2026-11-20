#!/bin/bash
# Resolves valid NX_BASE and NX_HEAD git refs for Nx affected and security scans.
# Handles MR diff bases, main push CI_COMMIT_BEFORE_SHA, zero-SHA fallbacks,
# shallow clones (GIT_DEPTH), and force-pushed / missing base SHAs.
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
  NX_HEAD="HEAD"
  NX_FALLBACK_ALL="0"

  if [ "${CI_PIPELINE_SOURCE:-}" = "merge_request_event" ] && [ -n "${CI_MERGE_REQUEST_DIFF_BASE_SHA:-}" ]; then
    candidate="$CI_MERGE_REQUEST_DIFF_BASE_SHA"
  elif [ -n "${CI_COMMIT_BEFORE_SHA:-}" ] && [ "$CI_COMMIT_BEFORE_SHA" != "$zero_sha" ]; then
    candidate="$CI_COMMIT_BEFORE_SHA"
  elif git rev-parse --verify HEAD~1 >/dev/null 2>&1; then
    candidate="HEAD~1"
  fi

  if [ -n "$candidate" ] && ! _is_valid_nx_base "$candidate"; then
    echo "NX_BASE candidate ($candidate) not directly reachable; attempting shallow fetch..."
    git fetch --no-tags --depth=200 origin "$candidate" 2>/dev/null || true
    if ! _is_valid_nx_base "$candidate" && [ -n "${CI_MERGE_REQUEST_TARGET_BRANCH_NAME:-}" ]; then
      git fetch --no-tags --depth=200 origin "$CI_MERGE_REQUEST_TARGET_BRANCH_NAME" 2>/dev/null || true
    fi
    if ! _is_valid_nx_base "$candidate" && [ "$(git rev-parse --is-shallow-repository 2>/dev/null || echo false)" = "true" ]; then
      git fetch --no-tags --unshallow origin 2>/dev/null || true
      if ! _is_valid_nx_base "$candidate" && [ -n "${CI_MERGE_REQUEST_TARGET_BRANCH_NAME:-}" ]; then
        git fetch --no-tags --unshallow origin "$CI_MERGE_REQUEST_TARGET_BRANCH_NAME" 2>/dev/null || true
      fi
    fi
  fi

  if [ -n "$candidate" ] && _is_valid_nx_base "$candidate"; then
    NX_BASE="$candidate"
  elif [ "${CI_PIPELINE_SOURCE:-}" = "merge_request_event" ] && [ -n "${CI_MERGE_REQUEST_TARGET_BRANCH_NAME:-}" ]; then
    echo "NX_BASE candidate invalid; computing merge-base with ${CI_MERGE_REQUEST_TARGET_BRANCH_NAME}..."
    local target_ref=""
    if git fetch --no-tags --depth=200 origin "$CI_MERGE_REQUEST_TARGET_BRANCH_NAME" 2>/dev/null; then
      target_ref="FETCH_HEAD"
    elif git rev-parse --verify "origin/${CI_MERGE_REQUEST_TARGET_BRANCH_NAME}" >/dev/null 2>&1; then
      target_ref="origin/${CI_MERGE_REQUEST_TARGET_BRANCH_NAME}"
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
