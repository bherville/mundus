#!/bin/bash
set -euo pipefail

MIRROR_REPO="${GITHUB_MIRROR_REPO:-bherville/mundus}"
MIRROR_URL="git@github.com:${MIRROR_REPO}.git"
SOURCE_REF="${SOURCE_REF:-HEAD}"

MIRROR_SHA=""
MIRROR_TAG=""
MIRROR_TAG_PUSHED="false"

write_mirror_env() {
  if [ -n "${GITHUB_MIRROR_ENV_OUT:-}" ]; then
    {
      echo "GITHUB_MIRROR_REPO=${MIRROR_REPO}"
      echo "GITHUB_MIRROR_SHA=${MIRROR_SHA}"
      echo "GITHUB_MIRROR_TAG=${MIRROR_TAG}"
      echo "GITHUB_MIRROR_TAG_PUSHED=${MIRROR_TAG_PUSHED}"
    } > "$GITHUB_MIRROR_ENV_OUT"
  fi
}

if [ -z "${GITHUB_MIRROR_SSH_KEY_B64:-}" ]; then
  echo "GITHUB_MIRROR_SSH_KEY_B64 is not set; skipping GitHub mirror sync."
  write_mirror_env
  exit 0
fi

TMP_DIR="$(mktemp -d)"
KEY_FILE="$TMP_DIR/id_ed25519"
KNOWN_HOSTS="$TMP_DIR/known_hosts"
CLONE_DIR="$TMP_DIR/mirror"

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

printf '%s' "$GITHUB_MIRROR_SSH_KEY_B64" | base64 -d > "$KEY_FILE" 2>/dev/null || \
  printf '%s' "$GITHUB_MIRROR_SSH_KEY_B64" | base64 -D > "$KEY_FILE"
chmod 600 "$KEY_FILE"

ssh-keyscan -t ed25519,rsa github.com > "$KNOWN_HOSTS" 2>/dev/null
export GIT_SSH_COMMAND="ssh -i $KEY_FILE -o IdentitiesOnly=yes -o UserKnownHostsFile=$KNOWN_HOSTS -o StrictHostKeyChecking=yes"

echo "Cloning shallow mirror of $MIRROR_REPO..."
if ! git clone --depth 1 --branch main "$MIRROR_URL" "$CLONE_DIR" 2>/dev/null; then
  git init -b main "$CLONE_DIR"
  git -C "$CLONE_DIR" remote add origin "$MIRROR_URL"
fi

# Clear mirror working tree while preserving .git
find "$CLONE_DIR" -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +

# Export clean snapshot from source ref without historical large blobs
git archive "$SOURCE_REF" | tar -x -C "$CLONE_DIR"

# Remove large generated/binary files that should never enter the public mirror
rm -f \
  "$CLONE_DIR/gitleaks-report.json" \
  "$CLONE_DIR/govuln-binary-report.json" \
  "$CLONE_DIR/apps/desktop/mundus" \
  "$CLONE_DIR/apps/desktop/mundus-cli" \
  "$CLONE_DIR/apps/cli/cli" \
  "$CLONE_DIR/apps/cli/test-cli"

git -C "$CLONE_DIR" config user.name "Mundus CI Mirror"
git -C "$CLONE_DIR" config user.email "ci-bot@bherville.com"
git -C "$CLONE_DIR" add -A

SHORT_SHA="$(git rev-parse --short "$SOURCE_REF" 2>/dev/null || echo "${CI_COMMIT_SHORT_SHA:-local}")"

if ! git -C "$CLONE_DIR" diff --cached --quiet; then
  git -C "$CLONE_DIR" commit -m "chore(mirror): sync from GitLab ($SHORT_SHA)"
  PUSH_ERR=""
  if ! PUSH_ERR="$(git -C "$CLONE_DIR" push origin main:main 2>&1)"; then
    echo "$PUSH_ERR" >&2
    if echo "$PUSH_ERR" | grep -q "workflow"; then
      echo "ERROR: GitHub rejected pushing changes under .github/workflows/ because the deploy key was created without the 'workflow' OAuth scope. Re-register the deploy key after 'gh auth refresh -s workflow' or push the workflow change via personal SSH." >&2
    fi
    exit 1
  fi
  echo "Synced main snapshot ($SHORT_SHA) to $MIRROR_REPO."
else
  echo "GitHub mirror main is already up to date with $SHORT_SHA."
fi

MIRROR_SHA="$(git -C "$CLONE_DIR" rev-parse HEAD 2>/dev/null || true)"

# Mirror release tag v$APP_VERSION if it exists in GitLab and is not yet on GitHub
if [ -n "${APP_VERSION:-}" ]; then
  RELEASE_TAG="v${APP_VERSION#v}"
  MIRROR_TAG="$RELEASE_TAG"
  if git rev-parse "refs/tags/$RELEASE_TAG" >/dev/null 2>&1; then
    if ! git -C "$CLONE_DIR" ls-remote --exit-code --tags origin "refs/tags/$RELEASE_TAG" >/dev/null 2>&1; then
      git -C "$CLONE_DIR" tag "$RELEASE_TAG"
      git -C "$CLONE_DIR" push origin "refs/tags/$RELEASE_TAG"
      MIRROR_TAG_PUSHED="true"
      echo "Pushed release tag $RELEASE_TAG to $MIRROR_REPO (triggers macOS Actions build)."
    else
      echo "Release tag $RELEASE_TAG already exists on $MIRROR_REPO."
    fi
  fi
fi

write_mirror_env
