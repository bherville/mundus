const fs = require("fs");
const path = require("path");
const {
  S3Client,
  PutObjectCommand,
  ListObjectVersionsCommand,
  DeleteObjectsCommand,
} = require("@aws-sdk/client-s3");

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

  // Read version from package.json
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
  const version = packageJson.version;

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

  const s3Client = new S3Client({
    endpoint: process.env.B2_ENDPOINT,
    region: process.env.B2_REGION || "us-west-004",
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });

  const uploadFile = async (filePath, objectKey, contentType) => {
    if (!fs.existsSync(filePath)) {
      console.warn(`File not found for upload: ${filePath}`);
      return;
    }
    const fileStream = fs.createReadStream(filePath);

    let cacheControl = "public, s-maxage=3600, max-age=3600";
    if (
      objectKey.endsWith("latest-version.json") ||
      objectKey.endsWith(".sha256")
    ) {
      cacheControl = "public, s-maxage=3600, max-age=300";
    }

    const command = new PutObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME,
      Key: objectKey,
      Body: fileStream,
      ContentType: contentType,
      CacheControl: cacheControl,
    });

    console.log(
      `Uploading ${objectKey} to B2 bucket ${process.env.B2_BUCKET_NAME} (${contentType}) with Cache-Control: ${cacheControl}...`,
    );
    await s3Client.send(command);
    console.log(`Successfully uploaded ${objectKey}.`);
  };

  // Upload all files in binDir
  const allFilesToUpload = fs
    .readdirSync(binDir)
    .filter((f) => fs.statSync(path.join(binDir, f)).isFile());

  const getContentType = (filename) => {
    if (filename.endsWith(".json")) return "application/json";
    if (filename.endsWith(".exe")) return "application/x-msdownload";
    if (filename.endsWith(".deb"))
      return "application/vnd.debian.binary-package";
    if (filename.endsWith(".rpm")) return "application/x-rpm";
    if (filename.endsWith(".sha256")) return "text/plain";
    return "application/octet-stream";
  };

  const b2Prefix = process.env.B2_PREFIX
    ? process.env.B2_PREFIX.replace(/^\/?(.*?)\/?$/, "$1/")
    : "";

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
