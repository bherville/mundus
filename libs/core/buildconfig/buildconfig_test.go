package buildconfig

import (
	"os"
	"testing"
)

func TestGetAddonsURL(t *testing.T) {
	oldEnv := os.Getenv("MUNDUS_REGISTRY_URL")
	defer func() {
		if oldEnv != "" {
			os.Setenv("MUNDUS_REGISTRY_URL", oldEnv)
		} else {
			os.Unsetenv("MUNDUS_REGISTRY_URL")
		}
	}()
	os.Unsetenv("MUNDUS_REGISTRY_URL")

	oldMode := UpdateMode
	defer func() { UpdateMode = oldMode }()
	UpdateMode = "cloudflare"

	// Test default
	if url := GetAddonsURL(); url != "https://apps.bherville.com/mundus-addons" {
		t.Errorf("Expected default addons URL to be https://apps.bherville.com/mundus-addons, got %s", url)
	}

	// Test environment variable override
	os.Setenv("MUNDUS_REGISTRY_URL", "https://custom.bherville.com/addons")
	if url := GetAddonsURL(); url != "https://custom.bherville.com/addons" {
		t.Errorf("Expected custom addons URL, got %s", url)
	}

	os.Unsetenv("MUNDUS_REGISTRY_URL")

	// Test b2-direct mode
	UpdateMode = "b2-direct"
	if url := GetAddonsURL(); url != B2AddonsURL {
		t.Errorf("Expected B2AddonsURL in b2-direct mode, got %s", url)
	}
}

func TestGetReleasesURL(t *testing.T) {
	oldEnv := os.Getenv("MUNDUS_RELEASES_URL")
	defer func() {
		if oldEnv != "" {
			os.Setenv("MUNDUS_RELEASES_URL", oldEnv)
		} else {
			os.Unsetenv("MUNDUS_RELEASES_URL")
		}
	}()
	os.Unsetenv("MUNDUS_RELEASES_URL")

	// Test default
	if url := GetReleasesURL(); url != "https://apps.bherville.com/mundus" {
		t.Errorf("Expected default releases URL to be https://apps.bherville.com/mundus, got %s", url)
	}

	// Test environment variable override
	os.Setenv("MUNDUS_RELEASES_URL", "https://custom.bherville.com/mundus")
	if url := GetReleasesURL(); url != "https://custom.bherville.com/mundus" {
		t.Errorf("Expected custom releases URL, got %s", url)
	}
}

func TestGetShareBaseURL(t *testing.T) {
	oldEnv := os.Getenv("MUNDUS_SHARE_URL")
	defer func() {
		if oldEnv != "" {
			os.Setenv("MUNDUS_SHARE_URL", oldEnv)
		} else {
			os.Unsetenv("MUNDUS_SHARE_URL")
		}
	}()
	os.Unsetenv("MUNDUS_SHARE_URL")

	// Test default
	if url := GetShareBaseURL(); url != "https://apps.bherville.com/mundus/s" {
		t.Errorf("Expected default share URL to be https://apps.bherville.com/mundus/s, got %s", url)
	}

	// Test environment variable override
	os.Setenv("MUNDUS_SHARE_URL", "https://custom.bherville.com/share")
	if url := GetShareBaseURL(); url != "https://custom.bherville.com/share" {
		t.Errorf("Expected custom share URL, got %s", url)
	}
}

func TestGetShortBaseURL(t *testing.T) {
	oldEnv := os.Getenv("MUNDUS_SHORT_URL")
	defer func() {
		if oldEnv != "" {
			os.Setenv("MUNDUS_SHORT_URL", oldEnv)
		} else {
			os.Unsetenv("MUNDUS_SHORT_URL")
		}
	}()
	os.Unsetenv("MUNDUS_SHORT_URL")

	// Test default
	if url := GetShortBaseURL(); url != "https://apps.bherville.com/s" {
		t.Errorf("Expected default short URL to be https://apps.bherville.com/s, got %s", url)
	}

	// Test environment variable override
	os.Setenv("MUNDUS_SHORT_URL", "https://custom.bherville.com/s")
	if url := GetShortBaseURL(); url != "https://custom.bherville.com/s" {
		t.Errorf("Expected custom short URL, got %s", url)
	}
}

func TestGetSocialBaseURL(t *testing.T) {
	oldEnv := os.Getenv("MUNDUS_SOCIAL_URL")
	defer func() {
		if oldEnv != "" {
			os.Setenv("MUNDUS_SOCIAL_URL", oldEnv)
		} else {
			os.Unsetenv("MUNDUS_SOCIAL_URL")
		}
	}()
	os.Unsetenv("MUNDUS_SOCIAL_URL")

	// Test default
	if url := GetSocialBaseURL(); url != "https://apps.bherville.com/mundus" {
		t.Errorf("Expected default social base URL to be https://apps.bherville.com/mundus, got %s", url)
	}

	// Test environment variable override
	os.Setenv("MUNDUS_SOCIAL_URL", "http://127.0.0.1:8787")
	if url := GetSocialBaseURL(); url != "http://127.0.0.1:8787" {
		t.Errorf("Expected custom social URL, got %s", url)
	}
}

func TestGetAccountBaseURL(t *testing.T) {
	oldAcc := os.Getenv("MUNDUS_ACCOUNT_URL")
	oldSoc := os.Getenv("MUNDUS_SOCIAL_URL")
	defer func() {
		if oldAcc != "" {
			os.Setenv("MUNDUS_ACCOUNT_URL", oldAcc)
		} else {
			os.Unsetenv("MUNDUS_ACCOUNT_URL")
		}
		if oldSoc != "" {
			os.Setenv("MUNDUS_SOCIAL_URL", oldSoc)
		} else {
			os.Unsetenv("MUNDUS_SOCIAL_URL")
		}
	}()
	os.Unsetenv("MUNDUS_ACCOUNT_URL")
	os.Unsetenv("MUNDUS_SOCIAL_URL")

	if url := GetAccountBaseURL(); url != "https://apps.bherville.com/mundus" {
		t.Errorf("Expected default account URL to be https://apps.bherville.com/mundus, got %s", url)
	}

	os.Setenv("MUNDUS_ACCOUNT_URL", "https://custom.bherville.com/account")
	if url := GetAccountBaseURL(); url != "https://custom.bherville.com/account" {
		t.Errorf("Expected custom account URL, got %s", url)
	}
}

func TestGetShortenEndpoint(t *testing.T) {
	oldEnv := os.Getenv("MUNDUS_SHORTEN_ENDPOINT")
	oldShare := os.Getenv("MUNDUS_SHARE_URL")
	defer func() {
		if oldEnv != "" {
			os.Setenv("MUNDUS_SHORTEN_ENDPOINT", oldEnv)
		} else {
			os.Unsetenv("MUNDUS_SHORTEN_ENDPOINT")
		}
		if oldShare != "" {
			os.Setenv("MUNDUS_SHARE_URL", oldShare)
		} else {
			os.Unsetenv("MUNDUS_SHARE_URL")
		}
	}()
	os.Unsetenv("MUNDUS_SHORTEN_ENDPOINT")
	os.Unsetenv("MUNDUS_SHARE_URL")

	// Test default
	if url := GetShortenEndpoint(); url != "https://apps.bherville.com/mundus/s/api/shorten" {
		t.Errorf("Expected default shorten endpoint to be https://apps.bherville.com/mundus/s/api/shorten, got %s", url)
	}

	// Test environment variable override
	os.Setenv("MUNDUS_SHORTEN_ENDPOINT", "https://custom.bherville.com/api/shorten")
	if url := GetShortenEndpoint(); url != "https://custom.bherville.com/api/shorten" {
		t.Errorf("Expected custom shorten endpoint, got %s", url)
	}
}

func TestGetLegacyURLs(t *testing.T) {
	if url := GetLegacyAddonsURL(); url != "https://mundus.bherville.com/addons" {
		t.Errorf("Expected legacy addons URL, got %s", url)
	}
	if url := GetLegacyReleasesURL(); url != "https://mundus.bherville.com/releases" {
		t.Errorf("Expected legacy releases URL, got %s", url)
	}
}

func TestIsCloudflareCDN(t *testing.T) {
	oldEnv := os.Getenv("MUNDUS_UPDATE_MODE")
	defer func() {
		if oldEnv != "" {
			os.Setenv("MUNDUS_UPDATE_MODE", oldEnv)
		} else {
			os.Unsetenv("MUNDUS_UPDATE_MODE")
		}
	}()
	os.Unsetenv("MUNDUS_UPDATE_MODE")

	oldMode := UpdateMode
	defer func() { UpdateMode = oldMode }()

	UpdateMode = "cloudflare"
	if !IsCloudflareCDN() {
		t.Errorf("Expected true when UpdateMode=cloudflare")
	}

	UpdateMode = "b2-direct"
	if IsCloudflareCDN() {
		t.Errorf("Expected false when UpdateMode=b2-direct")
	}

	os.Setenv("MUNDUS_UPDATE_MODE", "cloudflare")
	if !IsCloudflareCDN() {
		t.Errorf("Expected true when MUNDUS_UPDATE_MODE=cloudflare")
	}

	os.Setenv("MUNDUS_UPDATE_MODE", "b2-direct")
	if IsCloudflareCDN() {
		t.Errorf("Expected false when MUNDUS_UPDATE_MODE=b2-direct")
	}
}
