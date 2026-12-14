const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const wailsJsonPath = path.join(rootDir, "apps/desktop/wails.json");
const darwinInfoPlistPath = path.join(rootDir, "apps/desktop/build/darwin/Info.plist");
const cliVersionInfoPath = path.join(rootDir, "apps/cli/versioninfo.json");
const frontendPkgPath = path.join(rootDir, "apps/desktop/frontend/package.json");
const rootPkgPath = path.join(rootDir, "package.json");

const args = new Set(process.argv.slice(2));
const syncChangelog = args.has("--sync-changelog");
const syncPackages = args.has("--sync-packages");

if (!fs.existsSync(wailsJsonPath)) {
  console.error(`wails.json not found at: ${wailsJsonPath}`);
  process.exit(1);
}

function resolveVersion(fallbackVersion) {
  if (process.env.APP_VERSION) {
    return process.env.APP_VERSION.trim();
  }
  try {
    return execFileSync(
      "bash",
      [path.join(__dirname, "resolve-version.sh")],
      { cwd: rootDir, encoding: "utf8" },
    ).trim();
  } catch {
    return fallbackVersion;
  }
}

try {
  const wj = JSON.parse(fs.readFileSync(wailsJsonPath, "utf8"));
  const version = resolveVersion(wj.info ? wj.info.productVersion : "");
  if (!version) {
    throw new Error("Could not resolve application version");
  }

  if (syncChangelog) {
    try {
      execFileSync(
        process.execPath,
        [path.join(__dirname, "sync-app-changelog.js"), "--target-version", version],
        { cwd: rootDir, stdio: "inherit" },
      );
    } catch (err) {
      console.warn("Warning: sync-app-changelog.js failed:", err.message);
    }
  }

  if (wj.info) {
    wj.info.productVersion = version;
    if (process.env.B2_READ_KEY_ID)
      wj.info.b2ReadKeyId = process.env.B2_READ_KEY_ID;
    if (process.env.B2_READ_APP_KEY)
      wj.info.b2ReadAppKey = process.env.B2_READ_APP_KEY;
    if (process.env.B2_ADDON_READ_KEY_ID)
      wj.info.b2AddonReadKeyId = process.env.B2_ADDON_READ_KEY_ID;
    if (process.env.B2_ADDON_READ_APP_KEY)
      wj.info.b2AddonReadAppKey = process.env.B2_ADDON_READ_APP_KEY;
    if (process.env.B2_BUCKET_NAME)
      wj.info.b2BucketName = process.env.B2_BUCKET_NAME;
  }
  fs.writeFileSync(wailsJsonPath, JSON.stringify(wj, null, 2) + "\n");

  if (fs.existsSync(darwinInfoPlistPath)) {
    let plist = fs.readFileSync(darwinInfoPlistPath, "utf8");
    plist = plist
      .replace(
        /(<key>CFBundleVersion<\/key>\s*<string>)[^<]*(<\/string>)/,
        `$1${version}$2`,
      )
      .replace(
        /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]*(<\/string>)/,
        `$1${version}$2`,
      );
    fs.writeFileSync(darwinInfoPlistPath, plist);
  }

  if (fs.existsSync(cliVersionInfoPath)) {
    const vi = JSON.parse(fs.readFileSync(cliVersionInfoPath, "utf8"));
    const parts = version.split(".").map(Number);
    const fixed = {
      Major: parts[0] || 0,
      Minor: parts[1] || 0,
      Patch: parts[2] || 0,
      Build: 0,
    };
    if (vi.FixedFileInfo) {
      vi.FixedFileInfo.FileVersion = fixed;
      vi.FixedFileInfo.ProductVersion = fixed;
    }
    if (vi.StringFileInfo) {
      vi.StringFileInfo.FileVersion = version;
      vi.StringFileInfo.ProductVersion = version;
    }
    fs.writeFileSync(cliVersionInfoPath, JSON.stringify(vi, null, 2) + "\n");
  }

  if (syncPackages) {
    if (fs.existsSync(rootPkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(rootPkgPath, "utf8"));
      pkg.version = version;
      fs.writeFileSync(rootPkgPath, JSON.stringify(pkg, null, 2) + "\n");
    }
    if (fs.existsSync(frontendPkgPath)) {
      const fePkg = JSON.parse(fs.readFileSync(frontendPkgPath, "utf8"));
      fePkg.version = version;
      fs.writeFileSync(frontendPkgPath, JSON.stringify(fePkg, null, 2) + "\n");
    }
  }

  console.log(`Synced version (${version}) and build metadata.`);
} catch (err) {
  console.error("Failed to sync build info:", err);
  process.exit(1);
}
