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

    const updateInfo = {
        version: version,
        release_date: new Date().toISOString(),
        release_notes: releaseNotes,
        platforms: {
            "windows-amd64": {
                filename: 'MundusSetup.exe',
                checksum: readChecksum('MundusSetup.exe.sha256')
            },
            "linux-amd64-deb": {
                filename: 'mundus-linux-amd64.deb',
                checksum: readChecksum('mundus-linux-amd64.deb.sha256')
            },
            "linux-amd64-rpm": {
                filename: 'mundus-linux-amd64.rpm',
                checksum: readChecksum('mundus-linux-amd64.rpm.sha256')
            }
        }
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

        console.log(`Uploading ${objectKey} to B2 bucket ${process.env.B2_BUCKET_NAME}...`);
        await s3Client.send(command);
        console.log(`Successfully uploaded ${objectKey}.`);
    };

    await uploadFile(latestVersionJsonPath, 'latest-version.json', 'application/json');
    await uploadFile(path.join(binDir, 'MundusSetup.exe'), 'MundusSetup.exe', 'application/x-msdownload');
    await uploadFile(path.join(binDir, 'mundus-linux-amd64.deb'), 'mundus-linux-amd64.deb', 'application/vnd.debian.binary-package');
    await uploadFile(path.join(binDir, 'mundus-linux-amd64.rpm'), 'mundus-linux-amd64.rpm', 'application/x-rpm');
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
