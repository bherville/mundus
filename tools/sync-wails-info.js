const fs = require('fs');
const path = require('path');

const wailsJsonPath = path.resolve(__dirname, '../apps/desktop/wails.json');

if (!fs.existsSync(wailsJsonPath)) {
    console.error(`wails.json not found at: ${wailsJsonPath}`);
    process.exit(1);
}

try {
    const wj = JSON.parse(fs.readFileSync(wailsJsonPath, 'utf8'));
    if (wj.info) {
        // Fallback to resolve version if APP_VERSION is not in env
        let version = process.env.APP_VERSION;
        if (!version) {
            const { execSync } = require('child_process');
            try {
                version = execSync('bash tools/resolve-version.sh', { encoding: 'utf8' }).trim();
            } catch (e) {
                version = wj.info.productVersion;
            }
        }
        
        wj.info.productVersion = version;
        
        if (process.env.B2_READ_KEY_ID) wj.info.b2ReadKeyId = process.env.B2_READ_KEY_ID;
        if (process.env.B2_READ_APP_KEY) wj.info.b2ReadAppKey = process.env.B2_READ_APP_KEY;
        if (process.env.B2_ADDON_READ_KEY_ID) wj.info.b2AddonReadKeyId = process.env.B2_ADDON_READ_KEY_ID;
        if (process.env.B2_ADDON_READ_APP_KEY) wj.info.b2AddonReadAppKey = process.env.B2_ADDON_READ_APP_KEY;
        if (process.env.B2_BUCKET_NAME) wj.info.b2BucketName = process.env.B2_BUCKET_NAME;
        
        console.log(`Synced credentials and version (${version}) into wails.json`);
    }
    fs.writeFileSync(wailsJsonPath, JSON.stringify(wj, null, 2) + '\n');
} catch (err) {
    console.error('Failed to sync wails.json info:', err);
    process.exit(1);
}
