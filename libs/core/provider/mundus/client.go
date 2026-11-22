package mundus

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"gitlab.com/bherville/mundus/libs/core/buildconfig"
	"gitlab.com/bherville/mundus/libs/core/logger"
)

const (
	DefaultRegistryURL = "https://f004.backblazeb2.com/file/mundus-addons"
)

type RegistryAddon struct {
	ID            string   `json:"id"`
	Name          string   `json:"name"`
	Author        string   `json:"author"`
	Description   string   `json:"description"`
	Category      string   `json:"category"`
	Tags          []string `json:"tags,omitempty"`
	LatestVersion string   `json:"latest_version"`
	LastUpdated   int64    `json:"last_updated"`
	ManifestURL   string   `json:"manifest_url"`
}

type RegistryIndex struct {
	SchemaVersion string          `json:"schema_version"`
	UpdatedAt     string          `json:"updated_at"`
	Addons        []RegistryAddon `json:"addons"`
}

type RegistryVersionInfo struct {
	Version     string `json:"version"`
	ReleaseDate int64  `json:"release_date"`
	ManifestURL string `json:"manifest_url"`
	ArchiveURL  string `json:"archive_url"`
	SHA256      string `json:"sha256"`
}

type RegistryAddonManifest struct {
	SchemaVersion string                `json:"schema_version"`
	ID            string                `json:"id"`
	Name          string                `json:"name"`
	Author        string                `json:"author"`
	Description   string                `json:"description"`
	Category      string                `json:"category"`
	Tags          []string              `json:"tags,omitempty"`
	LatestVersion string                `json:"latest_version"`
	UpdatedAt     int64                 `json:"updated_at"`
	Versions      []RegistryVersionInfo `json:"versions"`
}

type RegistryDependency struct {
	Name               string `json:"name"`
	Provider           string `json:"provider,omitempty"`
	ID                 string `json:"id,omitempty"`
	URL                string `json:"url,omitempty"`
	VersionRequirement string `json:"version_requirement,omitempty"`
	Optional           bool   `json:"optional,omitempty"`
}

type RegistryVersionManifest struct {
	SchemaVersion    string               `json:"schema_version"`
	AddonID          string               `json:"addon_id"`
	Version          string               `json:"version"`
	ReleaseDate      int64                `json:"release_date"`
	GameAPIVersions  []string             `json:"game_api_versions"`
	ArchiveURL       string               `json:"archive_url"`
	SHA256           string               `json:"sha256"`
	ArchiveSizeBytes int64                `json:"archive_size_bytes"`
	Changelog        string               `json:"changelog"`
	Dependencies     []RegistryDependency `json:"dependencies"`
}

type Client struct {
	http        *http.Client
	baseURL     string
	keyID       string
	appKey      string
	authToken   string
	downloadURL string
	authMutex   sync.Mutex
	index       *RegistryIndex
	indexTime   time.Time
	indexMutex  sync.Mutex
	cache             map[string]*RegistryAddonManifest
	cacheTime         map[string]time.Time
	cacheMutex        sync.Mutex
	versionCache      map[string]*RegistryVersionManifest
	versionCacheTime  map[string]time.Time
	versionCacheMutex sync.Mutex
	ttl               time.Duration
	refreshMu         sync.Mutex
	forceRefresh      bool
	refreshedURLs     map[string]bool
}

func NewClient(keyID, appKey string) *Client {
	baseURL := buildconfig.GetAddonsURL()
	baseURL = strings.TrimSuffix(baseURL, "/")

	if keyID == "" {
		keyID = os.Getenv("B2_READ_KEY_ID")
	}
	if appKey == "" {
		appKey = os.Getenv("B2_READ_APP_KEY")
	}

	return &Client{
		http: &http.Client{
			Timeout: 15 * time.Second,
		},
		baseURL:          baseURL,
		keyID:            keyID,
		appKey:           appKey,
		cache:            make(map[string]*RegistryAddonManifest),
		cacheTime:        make(map[string]time.Time),
		versionCache:     make(map[string]*RegistryVersionManifest),
		versionCacheTime: make(map[string]time.Time),
		ttl:              5 * time.Minute,
		refreshedURLs:    make(map[string]bool),
	}
}

func (c *Client) ClearCache() {
	c.indexMutex.Lock()
	c.index = nil
	c.indexTime = time.Time{}
	c.indexMutex.Unlock()

	c.cacheMutex.Lock()
	c.cache = make(map[string]*RegistryAddonManifest)
	c.cacheTime = make(map[string]time.Time)
	c.cacheMutex.Unlock()

	c.versionCacheMutex.Lock()
	c.versionCache = make(map[string]*RegistryVersionManifest)
	c.versionCacheTime = make(map[string]time.Time)
	c.versionCacheMutex.Unlock()

	c.refreshMu.Lock()
	c.forceRefresh = true
	c.refreshedURLs = make(map[string]bool)
	c.refreshMu.Unlock()
}

// shouldBypassEdgeCache marks a metadata path to send edge-cache-bypass headers
// once per ClearCache cycle so forced update checks skip stale CDN/Worker caches.
func (c *Client) shouldBypassEdgeCache(relativePath string) bool {
	if strings.HasSuffix(strings.ToLower(relativePath), ".zip") {
		return false
	}

	c.refreshMu.Lock()
	defer c.refreshMu.Unlock()

	if !c.forceRefresh {
		return false
	}
	if c.refreshedURLs == nil {
		c.refreshedURLs = make(map[string]bool)
	}
	if c.refreshedURLs[relativePath] {
		return false
	}
	c.refreshedURLs[relativePath] = true
	return true
}

func setCacheBypassHeaders(req *http.Request, bypass bool) {
	if !bypass || req == nil {
		return
	}
	req.Header.Set("Cache-Control", "no-cache")
	req.Header.Set("Pragma", "no-cache")
}

func (c *Client) authorizeB2() error {
	c.authMutex.Lock()
	defer c.authMutex.Unlock()

	if c.keyID == "" || c.appKey == "" {
		return nil
	}

	logger.Info("Authorizing Backblaze B2 account for private addons...")
	req, err := http.NewRequest("GET", "https://api.backblazeb2.com/b2api/v3/b2_authorize_account", nil)
	if err != nil {
		return err
	}
	req.SetBasicAuth(c.keyID, c.appKey)

	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to authorize B2 for addons: status %d", resp.StatusCode)
	}

	var auth struct {
		AuthorizationToken string `json:"authorizationToken"`
		ApiInfo            struct {
			StorageApi struct {
				DownloadUrl string `json:"downloadUrl"`
			} `json:"storageApi"`
		} `json:"apiInfo"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&auth); err != nil {
		return err
	}

	c.authToken = auth.AuthorizationToken
	c.downloadURL = strings.TrimSuffix(auth.ApiInfo.StorageApi.DownloadUrl, "/")
	return nil
}

func (c *Client) getURL(relativePath string) string {
	rel := strings.TrimPrefix(relativePath, "/")
	base := strings.TrimSuffix(c.baseURL, "/")
	if (strings.HasSuffix(base, "/addons") || strings.HasSuffix(base, "/mundus-addons")) && strings.HasPrefix(rel, "addons/") {
		rel = strings.TrimPrefix(rel, "addons/")
	}
	return fmt.Sprintf("%s/%s", base, rel)
}

func (c *Client) getAuthState() (string, string) {
	c.authMutex.Lock()
	defer c.authMutex.Unlock()
	return c.authToken, c.downloadURL
}

func (c *Client) get(relativePath string) (*http.Response, error) {
	useB2Auth := !buildconfig.IsCloudflareCDN() && c.keyID != "" && c.appKey != ""
	authToken, downloadURL := c.getAuthState()
	if useB2Auth && authToken == "" {
		if err := c.authorizeB2(); err != nil {
			return nil, err
		}
		authToken, downloadURL = c.getAuthState()
	}

	var requestURL string
	if !buildconfig.IsCloudflareCDN() && downloadURL != "" {
		bucketName := os.Getenv("B2_ADDON_BUCKET_NAME")
		if bucketName == "" {
			bucketName = os.Getenv("B2_BUCKET_NAME")
		}
		if bucketName == "" {
			bucketName = "mundus-addons"
		}
		requestURL = fmt.Sprintf("%s/file/%s/%s", downloadURL, bucketName, strings.TrimPrefix(relativePath, "/"))
	} else {
		requestURL = c.getURL(relativePath)
	}

	bypassEdgeCache := c.shouldBypassEdgeCache(relativePath)

	req, err := http.NewRequest("GET", requestURL, nil)
	if err != nil {
		return nil, err
	}

	if !buildconfig.IsCloudflareCDN() && authToken != "" {
		req.Header.Set("Authorization", authToken)
	}
	setCacheBypassHeaders(req, bypassEdgeCache)

	resp, err := c.http.Do(req)
	if (err != nil || (resp != nil && resp.StatusCode >= 400)) && buildconfig.IsCloudflareCDN() && c.baseURL == buildconfig.CloudflareAddonsURL {
		if resp != nil {
			resp.Body.Close()
		}
		legacyRel := strings.TrimPrefix(relativePath, "/")
		if strings.HasPrefix(legacyRel, "addons/") {
			legacyRel = strings.TrimPrefix(legacyRel, "addons/")
		}
		legacyURL := fmt.Sprintf("%s/%s", strings.TrimSuffix(buildconfig.LegacyAddonsURL, "/"), legacyRel)
		if legacyReq, legacyErr := http.NewRequest("GET", legacyURL, nil); legacyErr == nil {
			setCacheBypassHeaders(legacyReq, bypassEdgeCache)
			if legacyResp, errDo := c.http.Do(legacyReq); errDo == nil && legacyResp.StatusCode == http.StatusOK {
				return legacyResp, nil
			} else if legacyResp != nil {
				return legacyResp, nil
			}
		}
	}
	if err != nil {
		return nil, err
	}

	if (resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden) && useB2Auth {
		resp.Body.Close()
		if err := c.authorizeB2(); err != nil {
			return nil, err
		}
		authToken, downloadURL = c.getAuthState()

		if downloadURL != "" {
			bucketName := os.Getenv("B2_ADDON_BUCKET_NAME")
			if bucketName == "" {
				bucketName = os.Getenv("B2_BUCKET_NAME")
			}
			if bucketName == "" {
				bucketName = "mundus-addons"
			}
			requestURL = fmt.Sprintf("%s/file/%s/%s", downloadURL, bucketName, strings.TrimPrefix(relativePath, "/"))
		} else {
			requestURL = c.getURL(relativePath)
		}

		req, err = http.NewRequest("GET", requestURL, nil)
		if err != nil {
			return nil, err
		}
		if authToken != "" {
			req.Header.Set("Authorization", authToken)
		}
		resp, err = c.http.Do(req)
		if err != nil {
			return nil, err
		}
	}

	return resp, nil
}

func (c *Client) FetchIndex() (*RegistryIndex, error) {
	c.indexMutex.Lock()
	defer c.indexMutex.Unlock()

	if c.index != nil && time.Since(c.indexTime) < c.ttl {
		return c.index, nil
	}

	logger.Infof("Fetching Mundus registry index...")
	resp, err := c.get("index.json")
	if err != nil {
		return nil, fmt.Errorf("failed to fetch registry index: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("registry index returned status: %d", resp.StatusCode)
	}

	var idx RegistryIndex
	if err := json.NewDecoder(resp.Body).Decode(&idx); err != nil {
		return nil, fmt.Errorf("failed to decode registry index: %w", err)
	}

	c.index = &idx
	c.indexTime = time.Now()
	return c.index, nil
}

func (c *Client) FetchAddonManifest(addonID string) (*RegistryAddonManifest, error) {
	c.cacheMutex.Lock()
	if manifest, ok := c.cache[addonID]; ok && time.Since(c.cacheTime[addonID]) < c.ttl {
		c.cacheMutex.Unlock()
		return manifest, nil
	}
	c.cacheMutex.Unlock()

	relativePath := fmt.Sprintf("%s/manifest.json", addonID)
	logger.Infof("Fetching addon manifest for %s...", addonID)
	resp, err := c.get(relativePath)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch addon manifest for %s: %w", addonID, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("addon manifest for %s returned status: %d", addonID, resp.StatusCode)
	}

	var manifest RegistryAddonManifest
	if err := json.NewDecoder(resp.Body).Decode(&manifest); err != nil {
		return nil, fmt.Errorf("failed to decode addon manifest for %s: %w", addonID, err)
	}

	c.cacheMutex.Lock()
	c.cache[addonID] = &manifest
	c.cacheTime[addonID] = time.Now()
	c.cacheMutex.Unlock()

	return &manifest, nil
}

func (c *Client) FetchVersionManifest(manifestURL string) (*RegistryVersionManifest, error) {
	c.versionCacheMutex.Lock()
	if vm, ok := c.versionCache[manifestURL]; ok && time.Since(c.versionCacheTime[manifestURL]) < c.ttl {
		c.versionCacheMutex.Unlock()
		return vm, nil
	}
	c.versionCacheMutex.Unlock()

	logger.Infof("Fetching version manifest from %s...", manifestURL)
	resp, err := c.get(manifestURL)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch version manifest: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("version manifest returned status: %d", resp.StatusCode)
	}

	var vm RegistryVersionManifest
	if err := json.NewDecoder(resp.Body).Decode(&vm); err != nil {
		return nil, fmt.Errorf("failed to decode version manifest: %w", err)
	}

	c.versionCacheMutex.Lock()
	c.versionCache[manifestURL] = &vm
	c.versionCacheTime[manifestURL] = time.Now()
	c.versionCacheMutex.Unlock()

	return &vm, nil
}

func (c *Client) Download(archiveURL string) ([]byte, error) {
	logger.Infof("Downloading archive from %s...", archiveURL)
	resp, err := c.get(archiveURL)
	if err != nil {
		return nil, fmt.Errorf("failed to download archive: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("download archive returned status: %d", resp.StatusCode)
	}

	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read archive response body: %w", err)
	}

	return data, nil
}
