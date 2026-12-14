#!/bin/bash
set -euo pipefail

if [ -z "${GITHUB_MIRROR_SSH_KEY_B64:-}" ]; then
  echo "GITHUB_MIRROR_SSH_KEY_B64 is not set; skipping macOS GitHub Actions build."
  exit 0
fi

MIRROR_REPO="${GITHUB_MIRROR_REPO:-bherville/mundus}"
MIRROR_URL="git@github.com:${MIRROR_REPO}.git"
SOURCE_REF="${SOURCE_REF:-HEAD}"
PIPELINE_ID="${CI_PIPELINE_ID:-local-${RANDOM}}"
BUILD_BRANCH="ci/build-${PIPELINE_ID}"

TMP_DIR="$(mktemp -d)"
KEY_FILE="$TMP_DIR/id_ed25519"
KNOWN_HOSTS="$TMP_DIR/known_hosts"
CLONE_DIR="$TMP_DIR/mirror"
WORKFLOWS_BACKUP="$TMP_DIR/workflows-backup"
BRANCH_PUSHED="false"

cleanup() {
  if [ "$BRANCH_PUSHED" = "true" ] && [ -d "$CLONE_DIR/.git" ]; then
    git -C "$CLONE_DIR" push origin ":refs/heads/${BUILD_BRANCH}" >/dev/null 2>&1 || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

printf '%s' "$GITHUB_MIRROR_SSH_KEY_B64" | base64 -d > "$KEY_FILE" 2>/dev/null || \
  printf '%s' "$GITHUB_MIRROR_SSH_KEY_B64" | base64 -D > "$KEY_FILE"
chmod 600 "$KEY_FILE"

ssh-keyscan -t ed25519,rsa github.com > "$KNOWN_HOSTS" 2>/dev/null
export GIT_SSH_COMMAND="ssh -i $KEY_FILE -o IdentitiesOnly=yes -o UserKnownHostsFile=$KNOWN_HOSTS -o StrictHostKeyChecking=yes"

echo "Preparing ephemeral macOS build branch ${BUILD_BRANCH} on ${MIRROR_REPO}..."
git clone --depth 1 --branch main "$MIRROR_URL" "$CLONE_DIR"
git -C "$CLONE_DIR" checkout -b "$BUILD_BRANCH"

if [ -d "$CLONE_DIR/.github/workflows" ]; then
  cp -R "$CLONE_DIR/.github/workflows" "$WORKFLOWS_BACKUP"
fi

# Replace working tree with clean archive from current GitLab commit
find "$CLONE_DIR" -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +
git archive "$SOURCE_REF" | tar -x -C "$CLONE_DIR"

# Remove large generated/binary files that should never enter the public mirror
rm -f \
  "$CLONE_DIR/gitleaks-report.json" \
  "$CLONE_DIR/govuln-binary-report.json" \
  "$CLONE_DIR/apps/desktop/mundus" \
  "$CLONE_DIR/apps/desktop/mundus-cli" \
  "$CLONE_DIR/apps/cli/cli" \
  "$CLONE_DIR/apps/cli/test-cli"

# Preserve mirror's .github/workflows so deploy key without 'workflow' scope can push MR builds
if [ -d "$WORKFLOWS_BACKUP" ]; then
  mkdir -p "$CLONE_DIR/.github"
  rm -rf "$CLONE_DIR/.github/workflows"
  cp -R "$WORKFLOWS_BACKUP" "$CLONE_DIR/.github/workflows"
fi

if [ -n "${APP_VERSION:-}" ]; then
  printf '%s\n' "${APP_VERSION#v}" > "$CLONE_DIR/.github-build-version"
fi

git -C "$CLONE_DIR" config user.name "Mundus CI Mirror"
git -C "$CLONE_DIR" config user.email "ci-bot@bherville.com"
git -C "$CLONE_DIR" add -A

if ! git -C "$CLONE_DIR" diff --cached --quiet; then
  git -C "$CLONE_DIR" commit -m "ci(macos): build snapshot for GitLab pipeline ${PIPELINE_ID} (v${APP_VERSION:-dev})"
else
  git -C "$CLONE_DIR" commit --allow-empty -m "ci(macos): build snapshot for GitLab pipeline ${PIPELINE_ID} (v${APP_VERSION:-dev})"
fi

PUSHED_SHA="$(git -C "$CLONE_DIR" rev-parse HEAD)"
git -C "$CLONE_DIR" push --force origin "HEAD:refs/heads/${BUILD_BRANCH}"
BRANCH_PUSHED="true"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
GITHUB_MIRROR_REPO="$MIRROR_REPO" \
GITHUB_MIRROR_SHA="$PUSHED_SHA" \
GITHUB_MIRROR_BRANCH="$BUILD_BRANCH" \
GITHUB_MIRROR_WAIT_ACTIVE="true" \
bash "$SCRIPT_DIR/wait-github-macos.sh"
