const fs = require("fs");
const path = require("path");

async function main() {
  const binDir = path.resolve(__dirname, "../apps/desktop/build/bin");

  if (
    !process.env.CLOUDFLARE_ZONE_ID ||
    !process.env.CLOUDFLARE_API_TOKEN ||
    (!process.env.MUNDUS_CDN_URL && !process.env.MUNDUS_RELEASES_URL)
  ) {
    throw new Error(
      "Missing required environment variables: CLOUDFLARE_ZONE_ID, CLOUDFLARE_API_TOKEN, or MUNDUS_CDN_URL/MUNDUS_RELEASES_URL",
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

  const primaryBase = (
    process.env.MUNDUS_RELEASES_URL ||
    `${(process.env.MUNDUS_CDN_URL || "https://apps.bherville.com").replace(/\/$/, "")}/mundus`
  ).replace(/\/$/, "");

  const legacyBase = (
    process.env.MUNDUS_LEGACY_RELEASES_URL ||
    "https://mundus.bherville.com/releases"
  ).replace(/\/$/, "");

  const baseUrls = [primaryBase];
  if (legacyBase && legacyBase !== primaryBase) {
    baseUrls.push(legacyBase);
  }

  const urlsToPurge = [];
  for (const b of baseUrls) {
    for (const file of files) {
      urlsToPurge.push(`${b}/${file}`);
    }
  }

  console.log(
    `Prepared ${urlsToPurge.length} URL(s) for cache purge across ${baseUrls.length} base(s):`,
  );
  baseUrls.forEach((b) => console.log(`  Base: ${b}`));
  urlsToPurge.forEach((url, idx) => {
    console.log(`  [${idx + 1}/${urlsToPurge.length}] ${url}`);
  });
  console.log("");

  // Cloudflare prefix purge requires that URI schemes (http:// or https://) be omitted.
  const prefixes = [];
  for (const b of baseUrls) {
    const prefixBase = b.replace(/^https?:\/\//, "");
    prefixes.push(`${prefixBase}/`, prefixBase);
  }
  console.log(
    `Purging path prefixes from Cloudflare cache (to clear Slice / Range chunks):`,
  );
  prefixes.forEach((p) => console.log(`  - ${p}`));
  const prefixResponse = await fetch(
    `https://api.cloudflare.com/client/v4/zones/${process.env.CLOUDFLARE_ZONE_ID}/purge_cache`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes }),
    },
  );

  const prefixResult = await prefixResponse.json();
  if (prefixResult.success) {
    console.log(
      `Successfully purged path prefixes. (API Request ID: ${prefixResult.result?.id || "N/A"})\n`,
    );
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
      console.log(
        `Successfully purged batch ${batchNum} of ${totalBatches}. (API Request ID: ${result.result?.id || "N/A"})\n`,
      );
    } else {
      console.error(
        `Cloudflare cache purge failed for batch ${batchNum}:`,
        result.errors,
      );
      throw new Error(
        `Cloudflare cache purge failed: ${JSON.stringify(result.errors)}`,
      );
    }
  }

  // Direct Worker cache refresh via Cache-Control: no-cache
  // The b2-private-proxy worker honors Cache-Control: no-cache by bypassing caches.default,
  // fetching fresh objects from B2, and overwriting the cache entry with ctx.waitUntil(cache.put(...)).
  console.log(
    "Refreshing Cloudflare Worker Cache API entries via Cache-Control: no-cache...",
  );
  for (const url of urlsToPurge) {
    try {
      const refreshRes = await fetch(url, {
        headers: { "Cache-Control": "no-cache" },
      });
      console.log(`  [${refreshRes.status}] Refreshed ${url}`);
    } catch (err) {
      console.warn(`  Failed to refresh ${url}: ${err.message}`);
    }
  }

  // Verification phase
  console.log("Waiting 3 seconds for cache purge to propagate...");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  for (const base of baseUrls) {
    const verifyUrl = `${base}/latest-version.json`;
    console.log(`Verifying purge state of manifest: ${verifyUrl}`);
    try {
      const headResponse = await fetch(verifyUrl, {
        method: "HEAD",
      });
      console.log("Verification Response Headers:");
      console.log(
        `  CF-Cache-Status : ${headResponse.headers.get("cf-cache-status") || "N/A"}`,
      );
      console.log(
        `  Cache-Control   : ${headResponse.headers.get("cache-control") || "N/A"}`,
      );
      console.log(
        `  Last-Modified   : ${headResponse.headers.get("last-modified") || "N/A"}`,
      );
      console.log(
        `  Age             : ${headResponse.headers.get("age") || "N/A"}`,
      );
      console.log(
        `  ETag            : ${headResponse.headers.get("etag") || "N/A"}`,
      );

      const cacheStatus = headResponse.headers.get("cf-cache-status");
      if (cacheStatus === "HIT") {
        console.warn(
          `WARNING: Manifest at ${verifyUrl} still shows cache HIT. This may be due to CDN propagation delay. The cache will self-heal shortly based on the configured Cache-Control headers.`,
        );
      } else {
        console.log(
          `Cache purge verification for ${verifyUrl} successful (status: ${headResponse.status}, cf-cache-status: ${cacheStatus || "MISS/BYPASS"}).`,
        );
      }
    } catch (err) {
      console.warn(
        `Cache purge verification for ${verifyUrl} skipped due to error: ${err.message}`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
