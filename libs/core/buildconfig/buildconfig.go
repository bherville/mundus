package buildconfig

import "os"

// These variables can be overridden at build time via -ldflags:
// -ldflags "-X gitlab.com/bherville/mundus/libs/core/buildconfig.UpdateMode=cloudflare"
var (
	// UpdateMode specifies the method used to pull updates: "cloudflare" (default) or "b2-direct"
	UpdateMode = "cloudflare"

	// CloudflareAddonsURL is the base CDN URL for Mundus addons
	CloudflareAddonsURL = "https://apps.bherville.com/mundus-addons"

	// CloudflareReleasesURL is the base CDN URL for Mundus app releases
	CloudflareReleasesURL = "https://apps.bherville.com/mundus"

	// CloudflareShareURL is the base web URL for Mundus share links
	CloudflareShareURL = "https://apps.bherville.com/mundus/s"

	// CloudflareShortBaseURL is the base short URL domain for Mundus share links
	CloudflareShortBaseURL = "https://apps.bherville.com/s"

	// CloudflareSocialURL is the base URL for the Mundus social sharing API
	CloudflareSocialURL = "https://apps.bherville.com/mundus"

	// LegacyAddonsURL is the legacy CDN URL for Mundus addons
	LegacyAddonsURL = "https://mundus.bherville.com/addons"

	// LegacyReleasesURL is the legacy CDN URL for Mundus app releases
	LegacyReleasesURL = "https://mundus.bherville.com/releases"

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

// GetShareBaseURL returns the configured share landing page base URL based on environment.
func GetShareBaseURL() string {
	if envURL := os.Getenv("MUNDUS_SHARE_URL"); envURL != "" {
		return envURL
	}
	return CloudflareShareURL
}

// GetShortBaseURL returns the configured short link base URL based on environment.
func GetShortBaseURL() string {
	if envURL := os.Getenv("MUNDUS_SHORT_URL"); envURL != "" {
		return envURL
	}
	return CloudflareShortBaseURL
}

// GetShortenEndpoint returns the API endpoint for creating short links.
func GetShortenEndpoint() string {
	if envURL := os.Getenv("MUNDUS_SHORTEN_ENDPOINT"); envURL != "" {
		return envURL
	}
	return GetShareBaseURL() + "/api/shorten"
}

// GetSocialBaseURL returns the configured social sharing base URL based on environment.
func GetSocialBaseURL() string {
	if envURL := os.Getenv("MUNDUS_SOCIAL_URL"); envURL != "" {
		return envURL
	}
	return CloudflareSocialURL
}

// GetAccountBaseURL returns the configured Mundus Account API base URL based on environment.
func GetAccountBaseURL() string {
	if envURL := os.Getenv("MUNDUS_ACCOUNT_URL"); envURL != "" {
		return envURL
	}
	return GetSocialBaseURL()
}

// GetLegacyAddonsURL returns the legacy addon registry URL for fallback checks.
func GetLegacyAddonsURL() string {
	return LegacyAddonsURL
}

// GetLegacyReleasesURL returns the legacy releases URL for fallback checks.
func GetLegacyReleasesURL() string {
	return LegacyReleasesURL
}

// IsCloudflareCDN returns true if updates should be pulled via Cloudflare CDN without B2 authentication.
func IsCloudflareCDN() bool {
	if mode := os.Getenv("MUNDUS_UPDATE_MODE"); mode != "" {
		return mode == "cloudflare"
	}
	return UpdateMode != "b2-direct"
}
