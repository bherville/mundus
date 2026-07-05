package esoui

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/provider"
)

var (
	globalFileList []APIAddon
	globalFileLock sync.Mutex
	lastFetch      time.Time

	globalCategoryList []APICategory
	globalCategoryLock sync.Mutex
	lastCategoryFetch  time.Time
)

// Client is an HTTP client wrapper for ESOUI Minion API.
type Client struct {
	http *http.Client
}

// NewClient creates a new API client configured for ESOUI.
func NewClient() *Client {
	// Clean up legacy cache files if they exist to reclaim space
	cleanupLegacyCache()

	return &Client{
		http: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

func cleanupLegacyCache() {
	configDir, err := os.UserConfigDir()
	if err != nil {
		return
	}
	legacyDir := filepath.Join(configDir, "mundus")
	if _, err := os.Stat(legacyDir); err == nil {
		_ = os.RemoveAll(filepath.Join(legacyDir, "details"))
		_ = os.Remove(filepath.Join(legacyDir, "filelist.json"))
		_ = os.Remove(filepath.Join(legacyDir, "categorylist.json"))
		if files, err := os.ReadDir(legacyDir); err == nil && len(files) == 0 {
			_ = os.Remove(legacyDir)
		}
	}
}

// ClearCache invalidates the global filelist, category cache, and details cache.
func (c *Client) ClearCache() {
	globalFileLock.Lock()
	globalFileList = nil
	lastFetch = time.Time{}
	globalFileLock.Unlock()

	globalCategoryLock.Lock()
	globalCategoryList = nil
	lastCategoryFetch = time.Time{}
	globalCategoryLock.Unlock()

	_ = provider.ClearProviderCacheDir("esoui")
}

func getCachePath() string {
	return filepath.Join(provider.GetProviderCacheDir("esoui"), "filelist.json")
}

// GetFileList fetches the global filelist.json and caches it in memory and on disk.
func (c *Client) GetFileList() ([]APIAddon, error) {
	globalFileLock.Lock()
	defer globalFileLock.Unlock()

	// Cache for 1 hour
	if globalFileList != nil && time.Since(lastFetch) < time.Hour {
		logger.Debugf("Returning global filelist from memory cache (cached %v ago)", time.Since(lastFetch).Round(time.Second))
		return globalFileList, nil
	}

	cachePath := getCachePath()

	// Check disk cache (24 hours)
	info, err := os.Stat(cachePath)
	if err == nil && time.Since(info.ModTime()) < 24*time.Hour {
		data, err := os.ReadFile(cachePath)
		if err == nil {
			var list []APIAddon
			if err := json.Unmarshal(data, &list); err == nil {
				logger.Debugf("Loaded global filelist from disk cache (cached %v ago)", time.Since(info.ModTime()).Round(time.Second))
				globalFileList = list
				lastFetch = time.Now()
				return globalFileList, nil
			}
		}
	}

	logger.Infof("Fetching global addon filelist from ESOUI API...")
	req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("%s%s", BaseAPIURL, APIFileListEndpoint), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mundus/1.0.0")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to fetch filelist: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var list []APIAddon
	if err := json.Unmarshal(body, &list); err != nil {
		return nil, err
	}

	// Save to disk cache
	os.MkdirAll(filepath.Dir(cachePath), 0755)
	if err := os.WriteFile(cachePath, body, 0644); err != nil {
		logger.Errorf("Failed to write filelist.json to disk cache: %v", err)
	}

	logger.Debugf("Fetched global filelist with %d entries", len(list))

	globalFileList = list
	lastFetch = time.Now()

	return globalFileList, nil
}

func getDetailsCachePath(id string) string {
	return filepath.Join(provider.GetProviderCacheDir("esoui"), "details", fmt.Sprintf("%s.json", id))
}

// GetDetails gets full metadata for a single addon by ID, utilizing a local disk cache.
func (c *Client) GetDetails(id string) (*APIAddon, error) {
	cachePath := getDetailsCachePath(id)

	// Check disk cache (24 hours)
	info, err := os.Stat(cachePath)
	if err == nil && time.Since(info.ModTime()) < 24*time.Hour {
		data, err := os.ReadFile(cachePath)
		if err == nil {
			var addons []APIAddon
			if err := json.Unmarshal(data, &addons); err == nil && len(addons) > 0 {
				if !c.isDetailsStale(&addons[0]) {
					logger.Debugf("Loaded details for addon %s from disk cache (cached %v ago)", id, time.Since(info.ModTime()).Round(time.Second))
					return &addons[0], nil
				}
				logger.Infof("Cached details for addon %s (version %s) are stale compared to filelist; fetching fresh details.", id, addons[0].UIVersion)
			}
		}
	}

	logger.Debugf("Fetching details for addon ID %s from ESOUI API", id)
	req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("%s%s/%s.json", BaseAPIURL, APIFileDetailsEndpoint, id), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mundus/1.0.0")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return nil, fmt.Errorf("404 Not Found: addon not found")
	}

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("unexpected status code: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	// Save to disk cache
	os.MkdirAll(filepath.Dir(cachePath), 0755)
	if err := os.WriteFile(cachePath, body, 0644); err != nil {
		logger.Errorf("Failed to write details cache for %s: %v", id, err)
	}

	var addons []APIAddon
	if err := json.Unmarshal(body, &addons); err != nil {
		return nil, err
	}

	if len(addons) == 0 {
		return nil, fmt.Errorf("addon not found in response")
	}

	return &addons[0], nil
}

// isDetailsStale checks if the cached details are stale compared to the file list.
func (c *Client) isDetailsStale(cached *APIAddon) bool {
	list, err := c.GetFileList()
	if err != nil {
		return false
	}
	for _, item := range list {
		if item.UIID == cached.UIID {
			return IsNewerVersion(item.UIVersion, cached.UIVersion)
		}
	}
	return false
}

// Download fetches the raw ZIP archive for an addon by getting the CDN link from filedetails.
func (c *Client) Download(id string) ([]byte, error) {
	details, err := c.GetDetails(id)
	if err != nil {
		return nil, err
	}

	if details.UIDownload == "" {
		return nil, fmt.Errorf("no download URL found for addon %s", id)
	}

	logger.Infof("Downloading addon ID %s from ESOUI CDN: %s", id, details.UIDownload)

	dlReq, err := http.NewRequest(http.MethodGet, details.UIDownload, nil)
	if err != nil {
		return nil, err
	}
	dlReq.Header.Set("User-Agent", "Mundus/1.0.0")

	dlResp, err := c.http.Do(dlReq)
	if err != nil {
		return nil, err
	}
	defer dlResp.Body.Close()

	if dlResp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("CDN download failed with status: %d", dlResp.StatusCode)
	}

	data, err := io.ReadAll(dlResp.Body)
	if err == nil {
		logger.Debugf("Successfully downloaded %d bytes for addon %s", len(data), id)
	}
	return data, err
}

// Search queries the cached filelist and returns a list of potential matches.
func (c *Client) Search(query string) ([]APIAddon, error) {
	list, err := c.GetFileList()
	if err != nil {
		return nil, err
	}

	tokens := strings.Fields(strings.ToLower(query))
	if len(tokens) == 0 {
		return []APIAddon{}, nil
	}

	var results []APIAddon
	for _, addon := range list {
		uiNameLower := strings.ToLower(addon.UIName)
		uiAuthorLower := strings.ToLower(addon.UIAuthorName)

		match := true
		for _, token := range tokens {
			if !strings.Contains(uiNameLower, token) && !strings.Contains(uiAuthorLower, token) {
				match = false
				break
			}
		}
		if match {
			results = append(results, addon)
		}
	}

	return results, nil
}

func getCategoryCachePath() string {
	return filepath.Join(provider.GetProviderCacheDir("esoui"), "categorylist.json")
}

// GetCategoryList fetches the global categorylist.json and caches it in memory and on disk.
func (c *Client) GetCategoryList() ([]APICategory, error) {
	globalCategoryLock.Lock()
	defer globalCategoryLock.Unlock()

	// Cache for 24 hours in memory (categories rarely change)
	if globalCategoryList != nil && time.Since(lastCategoryFetch) < 24*time.Hour {
		logger.Debugf("Returning global categorylist from memory cache (cached %v ago)", time.Since(lastCategoryFetch).Round(time.Second))
		return globalCategoryList, nil
	}

	cachePath := getCategoryCachePath()

	// Check disk cache (7 days)
	info, err := os.Stat(cachePath)
	if err == nil && time.Since(info.ModTime()) < 7*24*time.Hour {
		data, err := os.ReadFile(cachePath)
		if err == nil {
			var list []APICategory
			if err := json.Unmarshal(data, &list); err == nil {
				logger.Debugf("Loaded global categorylist from disk cache (cached %v ago)", time.Since(info.ModTime()).Round(time.Second))
				globalCategoryList = list
				lastCategoryFetch = time.Now()
				return globalCategoryList, nil
			}
		}
	}

	logger.Infof("Fetching global category list from ESOUI API...")
	req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("%s%s", BaseAPIURL, APICategoryListEndpoint), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mundus/1.0.0")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to fetch categorylist: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var list []APICategory
	if err := json.Unmarshal(body, &list); err != nil {
		return nil, err
	}

	// Save to disk cache
	os.MkdirAll(filepath.Dir(cachePath), 0755)
	if err := os.WriteFile(cachePath, body, 0644); err != nil {
		logger.Errorf("Failed to write categorylist.json to disk cache: %v", err)
	}

	logger.Debugf("Fetched global categorylist with %d entries", len(list))

	globalCategoryList = list
	lastCategoryFetch = time.Now()

	return globalCategoryList, nil
}

// GetCategoryMap returns a map of category ID to category Title.
func (c *Client) GetCategoryMap() (map[string]string, error) {
	list, err := c.GetCategoryList()
	if err != nil {
		return nil, err
	}

	m := make(map[string]string)
	for _, cat := range list {
		m[cat.ID] = strings.TrimSpace(cat.Title)
	}
	return m, nil
}
