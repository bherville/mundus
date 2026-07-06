const fs = require("fs");
const path = require("path");

async function main() {
  const binDir = path.resolve(__dirname, "../apps/desktop/build/bin");

  if (
    !process.env.CLOUDFLARE_ZONE_ID ||
    !process.env.CLOUDFLARE_API_TOKEN ||
    !process.env.MUNDUS_CDN_URL
  ) {
    throw new Error(
      "Missing required environment variables: CLOUDFLARE_ZONE_ID, CLOUDFLARE_API_TOKEN, or MUNDUS_CDN_URL",
    );
  }

  if (!fs.existsSync(binDir)) {
    console.log(`Binaries directory not found: ${binDir}. Nothing to purge.`);
    return;
  }

  const files = fs
    .readdirSync(binDir)
    .filter((f) => fs.statSync(path.join(binDir, f)).isFile());
  if (files.length === 0) {
    console.log("No files found in binaries directory. Nothing to purge.");
    return;
  }

  let base = (process.env.MUNDUS_RELEASES_URL || process.env.MUNDUS_CDN_URL).replace(/\/$/, "");
  if (!base.endsWith("/releases")) {
    base += "/releases";
  }
  const urlsToPurge = files.map((f) => `${base}/${f}`);

  console.log(`Prepared ${urlsToPurge.length} URL(s) for cache purge:`);
  urlsToPurge.forEach((url, idx) => {
    console.log(`  [${idx + 1}/${urlsToPurge.length}] ${url}`);
  });
  console.log("");

  // Cloudflare prefix purge requires that URI schemes (http:// or https://) be omitted.
  const prefixBase = base.replace(/^https?:\/\//, "");
  console.log(`Purging path prefixes from Cloudflare cache (to clear Slice / Range chunks):`);
  console.log(`  - ${prefixBase}/`);
  console.log(`  - ${prefixBase}`);
  const prefixResponse = await fetch(
    `https://api.cloudflare.com/client/v4/zones/${process.env.CLOUDFLARE_ZONE_ID}/purge_cache`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: [`${prefixBase}/`, prefixBase] }),
    },
  );

  const prefixResult = await prefixResponse.json();
  if (prefixResult.success) {
    console.log(`Successfully purged path prefixes. (API Request ID: ${prefixResult.result?.id || "N/A"})\n`);
  } else {
    console.error("Cloudflare prefix cache purge failed:", prefixResult.errors);
    throw new Error(
      `Cloudflare prefix cache purge failed: ${JSON.stringify(prefixResult.errors)}`,
    );
  }

  // Cloudflare purge cache by URL accepts up to 30 URLs per API call.
  const batchSize = 30;
  for (let i = 0; i < urlsToPurge.length; i += batchSize) {
    const batch = urlsToPurge.slice(i, i + batchSize);
    const batchNum = Math.floor(i / batchSize) + 1;
    const totalBatches = Math.ceil(urlsToPurge.length / batchSize);

    console.log(
      `Purging batch ${batchNum} of ${totalBatches} (${batch.length} URL(s)) from Cloudflare cache...`,
    );
    batch.forEach((url) => console.log(`  -> ${url}`));

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${process.env.CLOUDFLARE_ZONE_ID}/purge_cache`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ files: batch }),
      },
    );

    const result = await response.json();
    if (result.success) {
      console.log(`Successfully purged batch ${batchNum} of ${totalBatches}. (API Request ID: ${result.result?.id || "N/A"})\n`);
    } else {
      console.error(`Cloudflare cache purge failed for batch ${batchNum}:`, result.errors);
      throw new Error(
        `Cloudflare cache purge failed: ${JSON.stringify(result.errors)}`,
      );
    }
  }

  // Verification phase
  console.log("Waiting 3 seconds for cache purge to propagate...");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const verifyUrl = `${base}/latest-version.json`;
  console.log(`Verifying purge state of manifest: ${verifyUrl}`);
  try {
    const headResponse = await fetch(verifyUrl, {
      method: "HEAD",
      headers: {
        "Cache-Control": "no-cache", // avoid client-side cache
      },
    });
    console.log("Verification Response Headers:");
    console.log(`  CF-Cache-Status : ${headResponse.headers.get("cf-cache-status") || "N/A"}`);
    console.log(`  Cache-Control   : ${headResponse.headers.get("cache-control") || "N/A"}`);
    console.log(`  Last-Modified   : ${headResponse.headers.get("last-modified") || "N/A"}`);
    console.log(`  Age             : ${headResponse.headers.get("age") || "N/A"}`);
    console.log(`  ETag            : ${headResponse.headers.get("etag") || "N/A"}`);

    const cacheStatus = headResponse.headers.get("cf-cache-status");
    if (cacheStatus === "HIT") {
      console.warn("WARNING: Manifest still shows cache HIT. This may be due to CDN propagation delay. The cache will self-heal shortly based on the configured Cache-Control headers.");
    } else {
      console.log("Cache purge verification successful (non-HIT status received).");
    }
  } catch (err) {
    console.warn(`Cache purge verification skipped due to error: ${err.message}`);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
