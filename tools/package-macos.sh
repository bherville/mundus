#!/bin/bash
set -euo pipefail

ARCH="${ARCH:-arm64}"
VERSION="${APP_VERSION:-$(bash tools/resolve-version.sh)}"
export VERSION

echo "Packaging macOS $ARCH distribution artifacts (v$VERSION)..."

ROOT_DIR="$(pwd)"
BIN_DIR="$ROOT_DIR/apps/desktop/build/bin"
cd "$BIN_DIR"

APP_BUNDLE="Mundus.app"
if [ ! -d "$APP_BUNDLE" ] && [ -d "mundus.app" ]; then
  mv -f "mundus.app" "$APP_BUNDLE"
fi

if [ ! -d "$APP_BUNDLE" ]; then
  echo "ERROR: Expected Wails .app bundle not found in $BIN_DIR" >&2
  exit 1
fi

RESOURCES_DIR="$APP_BUNDLE/Contents/Resources"
mkdir -p "$RESOURCES_DIR"

if [ -f "$RESOURCES_DIR/iconfile.icns" ] && [ ! -f "$RESOURCES_DIR/icons.icns" ]; then
  cp "$RESOURCES_DIR/iconfile.icns" "$RESOURCES_DIR/icons.icns"
elif [ ! -f "$RESOURCES_DIR/icons.icns" ] && [ -f "$ROOT_DIR/apps/desktop/build/appicon.png" ] && command -v sips >/dev/null 2>&1 && command -v iconutil >/dev/null 2>&1; then
  ICONSET_DIR="$(mktemp -d)/icons.iconset"
  mkdir -p "$ICONSET_DIR"
  SRC_ICON="$ROOT_DIR/apps/desktop/build/appicon.png"
  sips -z 16 16     "$SRC_ICON" --out "$ICONSET_DIR/icon_16x16.png" >/dev/null
  sips -z 32 32     "$SRC_ICON" --out "$ICONSET_DIR/icon_16x16@2x.png" >/dev/null
  sips -z 32 32     "$SRC_ICON" --out "$ICONSET_DIR/icon_32x32.png" >/dev/null
  sips -z 64 64     "$SRC_ICON" --out "$ICONSET_DIR/icon_32x32@2x.png" >/dev/null
  sips -z 128 128   "$SRC_ICON" --out "$ICONSET_DIR/icon_128x128.png" >/dev/null
  sips -z 256 256   "$SRC_ICON" --out "$ICONSET_DIR/icon_128x128@2x.png" >/dev/null
  sips -z 256 256   "$SRC_ICON" --out "$ICONSET_DIR/icon_256x256.png" >/dev/null
  sips -z 512 512   "$SRC_ICON" --out "$ICONSET_DIR/icon_256x256@2x.png" >/dev/null
  sips -z 512 512   "$SRC_ICON" --out "$ICONSET_DIR/icon_512x512.png" >/dev/null
  sips -z 1024 1024 "$SRC_ICON" --out "$ICONSET_DIR/icon_512x512@2x.png" >/dev/null
  iconutil -c icns "$ICONSET_DIR" -o "$RESOURCES_DIR/icons.icns"
  rm -rf "$(dirname "$ICONSET_DIR")"
fi

CLI_OUT="mundus-cli-darwin-$ARCH"
if [ -f "mundus-cli" ]; then
  mv -f "mundus-cli" "$CLI_OUT"
fi

if [ -n "${APPLE_SIGNING_IDENTITY:-}" ]; then
  echo "Signing $APP_BUNDLE and $CLI_OUT with Developer ID..."
  codesign --force --deep --options runtime --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$APP_BUNDLE"
  if [ -f "$CLI_OUT" ]; then
    codesign --force --options runtime --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$CLI_OUT"
  fi
else
  echo "Ad-hoc signing $APP_BUNDLE and $CLI_OUT for Apple Silicon execution..."
  codesign --force --deep --sign - "$APP_BUNDLE"
  if [ -f "$CLI_OUT" ]; then
    codesign --force --sign - "$CLI_OUT"
  fi
fi

ZIP_OUT="mundus-darwin-$ARCH.zip"
rm -f "$ZIP_OUT"
ditto -c -k --sequesterRsrc --keepParent "$APP_BUNDLE" "$ZIP_OUT"

DMG_OUT="mundus-darwin-$ARCH.dmg"
rm -f "$DMG_OUT"
STAGING_DIR="$(mktemp -d)"
trap 'rm -rf "$STAGING_DIR"' EXIT
cp -R "$APP_BUNDLE" "$STAGING_DIR/"
ln -s /Applications "$STAGING_DIR/Applications"
hdiutil create -volname "Mundus $VERSION" -srcfolder "$STAGING_DIR" -ov -format UDZO "$DMG_OUT"
rm -rf "$STAGING_DIR"
trap - EXIT

if [ -n "${APPLE_SIGNING_IDENTITY:-}" ]; then
  codesign --force --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$DMG_OUT"
fi

if [ -n "${APPLE_NOTARY_KEY_PATH:-}" ] && [ -n "${APPLE_NOTARY_KEY_ID:-}" ] && [ -n "${APPLE_NOTARY_ISSUER_ID:-}" ]; then
  echo "Submitting $DMG_OUT and $ZIP_OUT for Apple notarization..."
  xcrun notarytool submit "$DMG_OUT" \
    --key "$APPLE_NOTARY_KEY_PATH" \
    --key-id "$APPLE_NOTARY_KEY_ID" \
    --issuer "$APPLE_NOTARY_ISSUER_ID" \
    --wait
  xcrun stapler staple "$DMG_OUT"

  xcrun notarytool submit "$ZIP_OUT" \
    --key "$APPLE_NOTARY_KEY_PATH" \
    --key-id "$APPLE_NOTARY_KEY_ID" \
    --issuer "$APPLE_NOTARY_ISSUER_ID" \
    --wait
fi

shasum -a 256 "$DMG_OUT" > "$DMG_OUT.sha256"
shasum -a 256 "$ZIP_OUT" > "$ZIP_OUT.sha256"
if [ -f "$CLI_OUT" ]; then
  shasum -a 256 "$CLI_OUT" > "$CLI_OUT.sha256"
fi

echo "Packaging macOS $ARCH complete."
