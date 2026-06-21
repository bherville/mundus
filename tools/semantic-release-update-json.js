const fs = require('fs');
const path = require('path');

async function prepare(pluginConfig, context) {
    const { nextRelease, logger } = context;
    const binDir = path.resolve(__dirname, '../apps/desktop/build/bin');
    const publicDir = path.resolve(__dirname, '../public');
    
    // Ensure public directory exists
    if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir, { recursive: true });
    }

    // Helper to safely read checksums
    const readChecksum = (filename) => {
        const filePath = path.join(binDir, filename);
        if (fs.existsSync(filePath)) {
            // Read and split to just get the hash, ignoring the filename part that usually comes after in sha256sum output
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
                url: `https://gitlab.com/bherville/mundus/-/releases/v${nextRelease.version}/downloads/MundusSetup.exe`,
                checksum: readChecksum('MundusSetup.exe.sha256')
            },
            "linux-amd64-deb": {
                url: `https://gitlab.com/bherville/mundus/-/releases/v${nextRelease.version}/downloads/mundus-linux-amd64.deb`,
                checksum: readChecksum('mundus-linux-amd64.deb.sha256')
            },
            "linux-amd64-rpm": {
                url: `https://gitlab.com/bherville/mundus/-/releases/v${nextRelease.version}/downloads/mundus-linux-amd64.rpm`,
                checksum: readChecksum('mundus-linux-amd64.rpm.sha256')
            }
        }
    };

    const outputPath = path.join(publicDir, 'latest-version.json');
    fs.writeFileSync(outputPath, JSON.stringify(updateInfo, null, 2));
    logger.log(`Wrote update JSON to ${outputPath}`);
}

module.exports = { prepare };
