const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

async function prepare(pluginConfig, context) {
    const { nextRelease, logger } = context;
    const binDir = path.resolve(__dirname, '../apps/desktop/build/bin');
    
    // We expect the user to provide the base URL for downloads via UPDATE_BASE_URL.
    // If not, we will default to a placeholder.
    const baseUrl = process.env.UPDATE_BASE_URL || 'https://f004.backblazeb2.com/file/mundus-releases';
    // Remove trailing slash if present
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');

    // Helper to safely read checksums
    const readChecksum = (filename) => {
        const filePath = path.join(binDir, filename);
        if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf8').trim();
            return content.split(/\s+/)[0];
        }
        logger.warn(`Checksum file not found: ${filePath}`);
        return '';
    };

    const updateInfo = {
        version: nextRelease.version,
        release_date: new Date().toISOString(),
        release_notes: nextRelease.notes,
        platforms: {
            "windows-amd64": {
                url: `${cleanBaseUrl}/MundusSetup.exe`,
                checksum: readChecksum('MundusSetup.exe.sha256')
            },
            "linux-amd64-deb": {
                url: `${cleanBaseUrl}/mundus-linux-amd64.deb`,
                checksum: readChecksum('mundus-linux-amd64.deb.sha256')
            },
            "linux-amd64-rpm": {
                url: `${cleanBaseUrl}/mundus-linux-amd64.rpm`,
                checksum: readChecksum('mundus-linux-amd64.rpm.sha256')
            }
        }
    };

    const latestVersionJsonPath = path.join(binDir, 'latest-version.json');
    fs.writeFileSync(latestVersionJsonPath, JSON.stringify(updateInfo, null, 2));
    logger.log(`Wrote update JSON to ${latestVersionJsonPath}`);

    // B2 Upload Process
    if (!process.env.B2_ENDPOINT || !process.env.B2_BUCKET_NAME || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
        logger.log("B2 credentials not found in environment, skipping B2 upload.");
        return;
    }

    const s3Client = new S3Client({
        endpoint: process.env.B2_ENDPOINT,
        region: process.env.B2_REGION || 'us-west-004', // B2 region
        credentials: {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
        }
    });

    const uploadFile = async (filePath, objectKey, contentType) => {
        if (!fs.existsSync(filePath)) {
            logger.warn(`File not found for upload: ${filePath}`);
            return;
        }
        const fileStream = fs.createReadStream(filePath);
        const command = new PutObjectCommand({
            Bucket: process.env.B2_BUCKET_NAME,
            Key: objectKey,
            Body: fileStream,
            ContentType: contentType
        });

        logger.log(`Uploading ${objectKey} to B2 bucket ${process.env.B2_BUCKET_NAME}...`);
        await s3Client.send(command);
        logger.log(`Successfully uploaded ${objectKey}.`);
    };

    // Upload latest-version.json
    await uploadFile(latestVersionJsonPath, 'latest-version.json', 'application/json');

    // Upload binaries
    await uploadFile(path.join(binDir, 'MundusSetup.exe'), 'MundusSetup.exe', 'application/x-msdownload');
    await uploadFile(path.join(binDir, 'mundus-linux-amd64.deb'), 'mundus-linux-amd64.deb', 'application/vnd.debian.binary-package');
    await uploadFile(path.join(binDir, 'mundus-linux-amd64.rpm'), 'mundus-linux-amd64.rpm', 'application/x-rpm');
}

module.exports = { prepare };
