const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

async function main() {
    const binDir = path.resolve(__dirname, '../apps/desktop/build/bin');
    const packageJsonPath = path.resolve(__dirname, '../package.json');
    const changelogPath = path.resolve(__dirname, '../CHANGELOG.md');

    // Read version from package.json
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    const version = packageJson.version;

    // Read latest release notes from CHANGELOG.md
    let releaseNotes = "";
    if (fs.existsSync(changelogPath)) {
        const changelog = fs.readFileSync(changelogPath, 'utf8');
        // Changesets format: ## x.y.z
        const matches = changelog.match(/## \d+\.\d+\.\d+.*?\n(.*?)(?=## \d+\.\d+\.\d+|$)/s);
        if (matches && matches[1]) {
            releaseNotes = matches[1].trim();
        }
    }
    
    const readChecksum = (filename) => {
        const filePath = path.join(binDir, filename);
        if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf8').trim();
            return content.split(/\s+/)[0];
        }
        console.warn(`Checksum file not found: ${filePath}`);
        return '';
    };

    const files = fs.readdirSync(binDir);
    const platforms = {};

    // Find all files that are not checksums or JSON
    const payloadFiles = files.filter(f => !f.endsWith('.sha256') && !f.endsWith('.json') && fs.statSync(path.join(binDir, f)).isFile());

    for (const file of payloadFiles) {
        let platformKey = null;

        if (file === 'MundusSetup.exe') {
            platformKey = 'windows-amd64';
        } else if (file === 'mundus-windows-amd64.exe') {
            platformKey = 'windows-amd64-exe';
        } else if (file === 'mundus-cli-windows-amd64.exe') {
            platformKey = 'windows-amd64-cli';
        } else if (file.endsWith('.deb')) {
            const match = file.match(/mundus-linux-(.+?)\.deb/);
            if (match) {
                platformKey = `linux-${match[1]}-deb`;
            }
        } else if (file.endsWith('.rpm')) {
            const match = file.match(/mundus-linux-(.+?)\.rpm/);
            if (match) {
                platformKey = `linux-${match[1]}-rpm`;
            }
        } else if (file.startsWith('mundus-cli-linux-')) {
            const arch = file.substring('mundus-cli-linux-'.length);
            if (arch) {
                platformKey = `linux-${arch}-cli`;
            }
        } else if (file.startsWith('mundus-linux-')) {
            const arch = file.substring('mundus-linux-'.length);
            if (arch) {
                platformKey = `linux-${arch}`;
            }
        }

        if (platformKey) {
            platforms[platformKey] = {
                filename: file,
                checksum: readChecksum(`${file}.sha256`)
            };
        }
    }

    const updateInfo = {
        version: version,
        release_date: new Date().toISOString(),
        release_notes: releaseNotes,
        platforms: platforms
    };

    const latestVersionJsonPath = path.join(binDir, 'latest-version.json');
    fs.writeFileSync(latestVersionJsonPath, JSON.stringify(updateInfo, null, 2));
    console.log(`Wrote update JSON to ${latestVersionJsonPath}`);

    // B2 Upload Process
    if (!process.env.B2_ENDPOINT || !process.env.B2_BUCKET_NAME || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
        console.log("B2 credentials not found in environment, skipping B2 upload.");
        return;
    }

    const s3Client = new S3Client({
        endpoint: process.env.B2_ENDPOINT,
        region: process.env.B2_REGION || 'us-west-004',
        credentials: {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
        }
    });

    const uploadFile = async (filePath, objectKey, contentType) => {
        if (!fs.existsSync(filePath)) {
            console.warn(`File not found for upload: ${filePath}`);
            return;
        }
        const fileStream = fs.createReadStream(filePath);
        const command = new PutObjectCommand({
            Bucket: process.env.B2_BUCKET_NAME,
            Key: objectKey,
            Body: fileStream,
            ContentType: contentType
        });

        console.log(`Uploading ${objectKey} to B2 bucket ${process.env.B2_BUCKET_NAME} (${contentType})...`);
        await s3Client.send(command);
        console.log(`Successfully uploaded ${objectKey}.`);
    };

    // Upload all files in binDir
    const allFilesToUpload = fs.readdirSync(binDir).filter(f => fs.statSync(path.join(binDir, f)).isFile());

    const getContentType = (filename) => {
        if (filename.endsWith('.json')) return 'application/json';
        if (filename.endsWith('.exe')) return 'application/x-msdownload';
        if (filename.endsWith('.deb')) return 'application/vnd.debian.binary-package';
        if (filename.endsWith('.rpm')) return 'application/x-rpm';
        if (filename.endsWith('.sha256')) return 'text/plain';
        return 'application/octet-stream';
    };

    for (const file of allFilesToUpload) {
        await uploadFile(path.join(binDir, file), file, getContentType(file));
    }

    // Cloudflare Cache Purge Process
    if (process.env.CLOUDFLARE_ZONE_ID && process.env.CLOUDFLARE_API_TOKEN && process.env.MUNDUS_CDN_URL) {
        console.log("Purging Cloudflare cache for published release files...");
        const base = process.env.MUNDUS_CDN_URL.replace(/\/$/, "");
        
        // Build array of URLs to purge (e.g. latest-version.json, binaries, checksums)
        const urlsToPurge = allFilesToUpload.map(f => `${base}/${f}`);
        
        try {
            const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${process.env.CLOUDFLARE_ZONE_ID}/purge_cache`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ files: urlsToPurge })
            });
            const result = await response.json();
            if (result.success) {
                console.log(`Successfully purged ${urlsToPurge.length} URLs from Cloudflare cache.`);
            } else {
                console.warn("Cloudflare cache purge failed:", result.errors);
            }
        } catch (err) {
            console.error("Error purging Cloudflare cache:", err.message);
        }
    } else {
        console.log("CLOUDFLARE_ZONE_ID, CLOUDFLARE_API_TOKEN, or MUNDUS_CDN_URL not set, skipping cache purge.");
    }
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
