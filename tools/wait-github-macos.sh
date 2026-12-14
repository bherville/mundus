#!/bin/bash
set -euo pipefail

MIRROR_REPO="${GITHUB_MIRROR_REPO:-bherville/mundus}"
MIRROR_SHA="${GITHUB_MIRROR_SHA:-}"
MIRROR_TAG="${GITHUB_MIRROR_TAG:-}"
MIRROR_BRANCH="${GITHUB_MIRROR_BRANCH:-}"
MIRROR_TAG_PUSHED="${GITHUB_MIRROR_TAG_PUSHED:-false}"
WAIT_ACTIVE="${GITHUB_MIRROR_WAIT_ACTIVE:-false}"
WAIT_TIMEOUT="${GITHUB_ACTIONS_WAIT_TIMEOUT:-1800}"
POLL_INTERVAL="${GITHUB_ACTIONS_POLL_INTERVAL:-15}"

if { [ "$WAIT_ACTIVE" != "true" ] && [ "$MIRROR_TAG_PUSHED" != "true" ]; } || [ -z "$MIRROR_SHA" ]; then
  echo "No active GitHub Actions macOS build triggered (WAIT_ACTIVE=${WAIT_ACTIVE}, MIRROR_TAG_PUSHED=${MIRROR_TAG_PUSHED}); skipping."
  exit 0
fi

post_gitlab_status() {
  local state="$1"
  local description="$2"
  local target_url="$3"
  local token="${GITLAB_ACCESS_TOKEN:-}"

  if [ -z "$token" ] || [ -z "${CI_API_V4_URL:-}" ] || [ -z "${CI_PROJECT_ID:-}" ] || [ -z "${CI_COMMIT_SHA:-}" ]; then
    return 0
  fi

  curl --silent --show-error --output /dev/null \
    --request POST \
    --header "PRIVATE-TOKEN: ${token}" \
    --data-urlencode "state=${state}" \
    --data-urlencode "name=macos-github-actions" \
    --data-urlencode "description=${description}" \
    --data-urlencode "target_url=${target_url}" \
    "${CI_API_V4_URL}/projects/${CI_PROJECT_ID}/statuses/${CI_COMMIT_SHA}" || true
}

github_api_get() {
  local url="$1"
  if [ -n "${GITHUB_TOKEN:-}" ]; then
    curl --fail --silent --show-error \
      --header "Accept: application/vnd.github+json" \
      --header "User-Agent: Mundus-GitLab-CI" \
      --header "Authorization: Bearer ${GITHUB_TOKEN}" \
      "$url"
  else
    curl --fail --silent --show-error \
      --header "Accept: application/vnd.github+json" \
      --header "User-Agent: Mundus-GitLab-CI" \
      "$url"
  fi
}

echo "Waiting for GitHub Actions macOS build on ${MIRROR_REPO} (branch=${MIRROR_BRANCH:-none}, tag=${MIRROR_TAG:-none}, sha=${MIRROR_SHA})..."

START_TS="$(date +%s)"
RUN_ID=""
RUN_URL=""

while [ -z "$RUN_ID" ]; do
  NOW_TS="$(date +%s)"
  ELAPSED=$((NOW_TS - START_TS))
  if [ "$ELAPSED" -ge 180 ]; then
    echo "Timed out waiting for GitHub Actions workflow run to appear for ${MIRROR_BRANCH:-${MIRROR_TAG:-$MIRROR_SHA}}."
    post_gitlab_status "failed" "Timed out waiting for GitHub Actions macOS run to start" "https://github.com/${MIRROR_REPO}/actions"
    exit 1
  fi

  RUNS_JSON="$(github_api_get "https://api.github.com/repos/${MIRROR_REPO}/actions/workflows/build-macos.yml/runs?event=push&per_page=10" || true)"
  if [ -n "$RUNS_JSON" ]; then
    MATCH="$(printf '%s' "$RUNS_JSON" | node -e '
      const fs = require("fs");
      const data = JSON.parse(fs.readFileSync(0, "utf8"));
      const sha = process.argv[1];
      const tag = process.argv[2];
      const branch = process.argv[3];
      const run = (data.workflow_runs || []).find(
        (r) =>
          r.head_sha === sha ||
          (tag && r.head_branch === tag) ||
          (branch && r.head_branch === branch)
      );
      if (run) {
        process.stdout.write(`${run.id}\t${run.html_url}`);
      }
    ' "$MIRROR_SHA" "$MIRROR_TAG" "$MIRROR_BRANCH" 2>/dev/null || true)"

    if [ -n "$MATCH" ]; then
      RUN_ID="${MATCH%%$'\t'*}"
      RUN_URL="${MATCH#*$'\t'}"
      break
    fi
  fi

  sleep 5
done

echo "GitHub Actions macOS build: ${RUN_URL}"
post_gitlab_status "running" "Building macOS Apple Silicon on GitHub Actions" "$RUN_URL"

LAST_STATUS=""
while true; do
  NOW_TS="$(date +%s)"
  ELAPSED=$((NOW_TS - START_TS))
  if [ "$ELAPSED" -ge "$WAIT_TIMEOUT" ]; then
    echo "Timed out after ${ELAPSED}s waiting for ${RUN_URL}."
    post_gitlab_status "failed" "Timed out waiting for GitHub Actions macOS build" "$RUN_URL"
    exit 1
  fi

  RUN_JSON="$(github_api_get "https://api.github.com/repos/${MIRROR_REPO}/actions/runs/${RUN_ID}" || true)"
  if [ -n "$RUN_JSON" ]; then
    PARSED="$(printf '%s' "$RUN_JSON" | node -e '
      const fs = require("fs");
      const r = JSON.parse(fs.readFileSync(0, "utf8"));
      process.stdout.write(`${r.status || ""}\t${r.conclusion || ""}`);
    ' 2>/dev/null || true)"

    STATUS="${PARSED%%$'\t'*}"
    CONCLUSION="${PARSED#*$'\t'}"

    if [ "$STATUS" != "$LAST_STATUS" ] && [ -n "$STATUS" ]; then
      echo "[${ELAPSED}s] GitHub Actions status: ${STATUS}"
      LAST_STATUS="$STATUS"
    fi

    if [ "$STATUS" = "completed" ]; then
      if [ "$CONCLUSION" = "success" ]; then
        echo "macOS Apple Silicon build succeeded: ${RUN_URL}"
        post_gitlab_status "success" "macOS Apple Silicon build succeeded" "$RUN_URL"
        exit 0
      fi

      echo "macOS Apple Silicon build failed (conclusion=${CONCLUSION}): ${RUN_URL}"
      JOBS_JSON="$(github_api_get "https://api.github.com/repos/${MIRROR_REPO}/actions/runs/${RUN_ID}/jobs" || true)"
      if [ -n "$JOBS_JSON" ]; then
        printf '%s' "$JOBS_JSON" | node -e '
          const fs = require("fs");
          const data = JSON.parse(fs.readFileSync(0, "utf8"));
          for (const j of data.jobs || []) {
            if (j.conclusion !== "success") {
              console.error(`Failed job: ${j.name} (${j.conclusion})`);
              for (const s of j.steps || []) {
                if (s.conclusion && s.conclusion !== "success" && s.conclusion !== "skipped") {
                  console.error(`  - Step failed: ${s.name} (${s.conclusion})`);
                }
              }
            }
          }
        ' || true
      fi
      post_gitlab_status "failed" "macOS Apple Silicon build ${CONCLUSION}" "$RUN_URL"
      exit 1
    fi
  fi

  sleep "$POLL_INTERVAL"
done
