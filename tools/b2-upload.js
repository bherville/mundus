const fs = require("fs");
const path = require("path");
const https = require("https");
const { createRequire } = require("module");
const {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  ListObjectVersionsCommand,
  DeleteObjectsCommand,
} = require("@aws-sdk/client-s3");

function getHttpHandler() {
  try {
    const s3Path = require.resolve("@aws-sdk/client-s3");
    const s3Req = createRequire(s3Path);
    return s3Req("@smithy/node-http-handler").NodeHttpHandler;
  } catch {
    try {
      return require("@smithy/node-http-handler").NodeHttpHandler;
    } catch {
      return null;
    }
  }
}

async function pruneOldVersions(s3Client, bucketName, prefix = "") {
  console.log(`Pruning non-current versions in B2 bucket ${bucketName}...`);
  let isTruncated = true;
  let keyMarker = undefined;
  let versionIdMarker = undefined;

  while (isTruncated) {
    const listParams = {
      Bucket: bucketName,
      KeyMarker: keyMarker,
      VersionIdMarker: versionIdMarker,
    };
    if (prefix) {
      listParams.Prefix = prefix;
    }
    const listCommand = new ListObjectVersionsCommand(listParams);
    const response = await s3Client.send(listCommand);

    const objectsToDelete = [];

    if (response.Versions) {
      for (const version of response.Versions) {
        if (
          !version.IsLatest &&
          version.VersionId &&
          version.VersionId !== "null"
        ) {
          objectsToDelete.push({
            Key: version.Key,
            VersionId: version.VersionId,
          });
        }
      }
    }

    if (response.DeleteMarkers) {
      for (const marker of response.DeleteMarkers) {
        if (
          !marker.IsLatest &&
          marker.VersionId &&
          marker.VersionId !== "null"
        ) {
          objectsToDelete.push({
            Key: marker.Key,
            VersionId: marker.VersionId,
          });
        }
      }
    }

    if (objectsToDelete.length > 0) {
      console.log(
        `Deleting ${objectsToDelete.length} non-current version(s)/delete marker(s)...`,
      );
      for (let i = 0; i < objectsToDelete.length; i += 1000) {
        const batch = objectsToDelete.slice(i, i + 1000);
        const deleteCommand = new DeleteObjectsCommand({
          Bucket: bucketName,
          Delete: { Objects: batch },
        });
        await s3Client.send(deleteCommand);
      }
    }

    isTruncated = response.IsTruncated;
    keyMarker = response.NextKeyMarker;
    versionIdMarker = response.NextVersionIdMarker;
  }
  console.log("Bucket version pruning complete.");
}

async function main() {
  const mergeManifest = process.argv.includes("--merge-manifest");
  const binDir = path.resolve(__dirname, "../apps/desktop/build/bin");
  const packageJsonPath = path.resolve(__dirname, "../package.json");
  const desktopChangelogPath = path.resolve(
    __dirname,
    "../apps/desktop/CHANGELOG.md",
  );
  const rootChangelogPath = path.resolve(__dirname, "../CHANGELOG.md");
  const changelogPath = fs.existsSync(desktopChangelogPath)
    ? desktopChangelogPath
    : rootChangelogPath;

  // Read version from APP_VERSION or package.json
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
  const version = (process.env.APP_VERSION || packageJson.version || "")
    .trim()
    .replace(/^v/, "");

  // Read latest release notes from CHANGELOG.md
  let releaseNotes = "";
  if (fs.existsSync(changelogPath)) {
    const changelog = fs.readFileSync(changelogPath, "utf8");
    // Changesets format: ## x.y.z
    const matches = changelog.match(
      /## \d+\.\d+\.\d+.*?\n(.*?)(?=## \d+\.\d+\.\d+|$)/s,
    );
    if (matches && matches[1]) {
      releaseNotes = matches[1].trim();
    }
  }

  const readChecksum = (filename) => {
    const filePath = path.join(binDir, filename);
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, "utf8").trim();
      return content.split(/\s+/)[0];
    }
    console.warn(`Checksum file not found: ${filePath}`);
    return "";
  };

  const files = fs.readdirSync(binDir);
  const platforms = {};

  // Find all files that are not checksums or JSON
  const payloadFiles = files.filter(
    (f) =>
      !f.endsWith(".sha256") &&
      !f.endsWith(".json") &&
      fs.statSync(path.join(binDir, f)).isFile(),
  );

  for (const file of payloadFiles) {
    let platformKey = null;

    if (file === "MundusSetup.exe") {
      platformKey = "windows-amd64";
    } else if (file === "mundus-windows-amd64.exe") {
      platformKey = "windows-amd64-exe";
    } else if (file === "mundus-cli-windows-amd64.exe") {
      platformKey = "windows-amd64-cli";
    } else if (file.endsWith(".deb")) {
      const match = file.match(/mundus-linux-(.+?)\.deb/);
      if (match) {
        platformKey = `linux-${match[1]}-deb`;
      }
    } else if (file.endsWith(".rpm")) {
      const match = file.match(/mundus-linux-(.+?)\.rpm/);
      if (match) {
        platformKey = `linux-${match[1]}-rpm`;
      }
    } else if (file.startsWith("mundus-cli-linux-")) {
      const arch = file.substring("mundus-cli-linux-".length);
      if (arch) {
        platformKey = `linux-${arch}-cli`;
      }
    } else if (file.startsWith("mundus-linux-")) {
      const arch = file.substring("mundus-linux-".length);
      if (arch) {
        platformKey = `linux-${arch}`;
      }
    } else if (file.startsWith("mundus-darwin-") && file.endsWith(".dmg")) {
      const match = file.match(/^mundus-darwin-(.+?)\.dmg$/);
      if (match) {
        platformKey = `darwin-${match[1]}`;
      }
    } else if (file.startsWith("mundus-darwin-") && file.endsWith(".zip")) {
      const match = file.match(/^mundus-darwin-(.+?)\.zip$/);
      if (match) {
        platformKey = `darwin-${match[1]}-zip`;
      }
    } else if (file.startsWith("mundus-cli-darwin-")) {
      const arch = file.substring("mundus-cli-darwin-".length);
      if (arch) {
        platformKey = `darwin-${arch}-cli`;
      }
    }

    if (platformKey) {
      platforms[platformKey] = {
        filename: file,
        checksum: readChecksum(`${file}.sha256`),
      };
    }
  }

  const updateInfo = {
    version: version,
    release_date: new Date().toISOString(),
    release_notes: releaseNotes,
    platforms: platforms,
  };

  const latestVersionJsonPath = path.join(binDir, "latest-version.json");
  fs.writeFileSync(latestVersionJsonPath, JSON.stringify(updateInfo, null, 2));
  console.log(`Wrote update JSON to ${latestVersionJsonPath}`);

  const dotenvPath = path.resolve(__dirname, "../b2-uploaded.env");
  fs.writeFileSync(dotenvPath, "B2_FILES_UPLOADED=false\n");

  // B2 Upload Process
  if (
    !process.env.B2_ENDPOINT ||
    !process.env.B2_BUCKET_NAME ||
    !process.env.AWS_ACCESS_KEY_ID ||
    !process.env.AWS_SECRET_ACCESS_KEY
  ) {
    console.log("B2 credentials not found in environment, skipping B2 upload.");
    return;
  }

  const clientConfig = {
    endpoint: process.env.B2_ENDPOINT,
    region: process.env.B2_REGION || "us-west-004",
    maxAttempts: 4,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  };

  const NodeHttpHandler = getHttpHandler();
  if (NodeHttpHandler) {
    clientConfig.requestHandler = new NodeHttpHandler({
      httpsAgent: new https.Agent({ keepAlive: false }),
      connectionTimeout: 10000,
      socketTimeout: 30000,
      requestTimeout: 60000,
      throwOnRequestTimeout: true,
    });
    console.log(
      "Configured S3Client with custom NodeHttpHandler timeouts (keepAlive: false, 10s connect, 30s socket, 60s request).",
    );
  } else {
    console.warn(
      "Warning: @smithy/node-http-handler not found; falling back to default S3 request handler.",
    );
  }

  const s3Client = new S3Client(clientConfig);
  // Remove Expect: 100-continue middleware to prevent Backblaze B2 gateway stalls on large PUTs
  s3Client.middlewareStack.remove("addExpectContinueMiddleware");

  const b2Prefix = process.env.B2_PREFIX
    ? process.env.B2_PREFIX.replace(/^\/?(.*?)\/?$/, "$1/")
    : "";

  if (mergeManifest) {
    try {
      const existingRes = await s3Client.send(
        new GetObjectCommand({
          Bucket: process.env.B2_BUCKET_NAME,
          Key: `${b2Prefix}latest-version.json`,
        }),
      );
      const bodyText = await existingRes.Body.transformToString();
      const existing = JSON.parse(bodyText);
      if (
        existing &&
        existing.version === version &&
        existing.platforms &&
        typeof existing.platforms === "object"
      ) {
        updateInfo.platforms = { ...existing.platforms, ...platforms };
        if (!updateInfo.release_notes && existing.release_notes) {
          updateInfo.release_notes = existing.release_notes;
        }
        fs.writeFileSync(
          latestVersionJsonPath,
          JSON.stringify(updateInfo, null, 2),
        );
        console.log(
          `Merged ${Object.keys(platforms).length} platform(s) into existing B2 manifest for v${version}.`,
        );
      } else {
        console.log(
          `Existing B2 manifest version (${existing?.version}) differs from v${version}; writing fresh manifest.`,
        );
      }
    } catch (mergeErr) {
      console.log(
        `No existing B2 manifest merged (${mergeErr.name || mergeErr.message}); writing fresh manifest for v${version}.`,
      );
    }
  }

  const uploadFile = async (
    filePath,
    objectKey,
    contentType,
    maxRetries = 4,
  ) => {
    if (!fs.existsSync(filePath)) {
      console.warn(`File not found for upload: ${filePath}`);
      return;
    }

    const fileSize = fs.statSync(filePath).size;
    const fileSizeMB = (fileSize / (1024 * 1024)).toFixed(2);
    let cacheControl = "public, s-maxage=3600, max-age=3600";
    if (
      objectKey.endsWith("latest-version.json") ||
      objectKey.endsWith(".sha256")
    ) {
      cacheControl = "public, s-maxage=3600, max-age=300";
    }

    // Read full file into Buffer upfront so @aws-sdk handles checksums and retries reliably
    const fileBuffer = fs.readFileSync(filePath);

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const startTime = Date.now();
      try {
        const command = new PutObjectCommand({
          Bucket: process.env.B2_BUCKET_NAME,
          Key: objectKey,
          Body: fileBuffer,
          ContentLength: fileSize,
          ContentType: contentType,
          CacheControl: cacheControl,
        });

        console.log(
          `Uploading ${objectKey} to B2 bucket ${process.env.B2_BUCKET_NAME} (${contentType}, ${fileSize} bytes / ${fileSizeMB} MB) with Cache-Control: ${cacheControl} (attempt ${attempt}/${maxRetries})...`,
        );
        await s3Client.send(command, {
          abortSignal: AbortSignal.timeout(60000),
        });
        const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`Successfully uploaded ${objectKey} in ${durationSec}s.`);
        return;
      } catch (err) {
        const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
        if (attempt === maxRetries) {
          console.error(
            `Failed to upload ${objectKey} after ${maxRetries} attempts (${durationSec}s elapsed):`,
            err.message,
          );
          throw err;
        }
        const delayMs = 1500 * Math.pow(2, attempt - 1);
        console.warn(
          `Upload of ${objectKey} failed on attempt ${attempt}/${maxRetries} after ${durationSec}s (${err.name || "Error"}: ${err.message}). Retrying in ${delayMs}ms...`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  };

  // Upload all files in binDir, ensuring manifest (latest-version.json) is uploaded last
  const allFilesToUpload = fs
    .readdirSync(binDir)
    .filter((f) => fs.statSync(path.join(binDir, f)).isFile())
    .sort((a, b) => {
      if (a === "latest-version.json") return 1;
      if (b === "latest-version.json") return -1;
      return a.localeCompare(b);
    });

  const getContentType = (filename) => {
    if (filename.endsWith(".json")) return "application/json";
    if (filename.endsWith(".exe")) return "application/x-msdownload";
    if (filename.endsWith(".deb"))
      return "application/vnd.debian.binary-package";
    if (filename.endsWith(".rpm")) return "application/x-rpm";
    if (filename.endsWith(".dmg")) return "application/x-apple-diskimage";
    if (filename.endsWith(".zip")) return "application/zip";
    if (filename.endsWith(".sha256")) return "text/plain";
    return "application/octet-stream";
  };

  for (const file of allFilesToUpload) {
    await uploadFile(
      path.join(binDir, file),
      b2Prefix + file,
      getContentType(file),
    );
  }

  // Prune non-current object versions to ensure only one copy of each binary/checksum is kept
  try {
    await pruneOldVersions(s3Client, process.env.B2_BUCKET_NAME, b2Prefix);
  } catch (pruneErr) {
    console.error(
      "Warning: Failed to prune old B2 object versions:",
      pruneErr.message,
    );
  }

  // Write successful upload flag
  fs.writeFileSync(dotenvPath, "B2_FILES_UPLOADED=true\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
