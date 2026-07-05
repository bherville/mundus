package buildconfig

import "os"

// These variables can be overridden at build time via -ldflags:
// -ldflags "-X gitlab.com/bherville/mundus/libs/core/buildconfig.UpdateMode=cloudflare"
var (
	// UpdateMode specifies the method used to pull updates: "cloudflare" (default) or "b2-direct"
	UpdateMode = "cloudflare"

	// CloudflareAddonsURL is the base CDN URL for Mundus addons
	CloudflareAddonsURL = "https://mundus.bherville.com/addons"

	// CloudflareReleasesURL is the base CDN URL for Mundus app releases
	CloudflareReleasesURL = "https://mundus.bherville.com/releases"

	// B2AddonsURL is the default direct B2 bucket URL for Mundus addons
	B2AddonsURL = "https://f004.backblazeb2.com/file/mundus-addons"
)

// GetAddonsURL returns the configured addon registry base URL based on environment or UpdateMode.
func GetAddonsURL() string {
	if envURL := os.Getenv("MUNDUS_REGISTRY_URL"); envURL != "" {
		return envURL
	}
	if UpdateMode == "b2-direct" {
		return B2AddonsURL
	}
	return CloudflareAddonsURL
}

// GetReleasesURL returns the configured releases base URL based on environment or UpdateMode.
func GetReleasesURL() string {
	if envURL := os.Getenv("MUNDUS_RELEASES_URL"); envURL != "" {
		return envURL
	}
	return CloudflareReleasesURL
}

// IsCloudflareCDN returns true if updates should be pulled via Cloudflare CDN without B2 authentication.
func IsCloudflareCDN() bool {
	if mode := os.Getenv("MUNDUS_UPDATE_MODE"); mode != "" {
		return mode == "cloudflare"
	}
	return UpdateMode != "b2-direct"
}
