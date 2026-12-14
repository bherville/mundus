package main

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
	"golang.org/x/mod/semver"
	"gitlab.com/bherville/mundus/libs/core/buildconfig"
	"gitlab.com/bherville/mundus/libs/core/queue"
)

type PlatformUpdateInfo struct {
	Filename string `json:"filename"`
	Checksum string `json:"checksum"`
}

type UpdateInfo struct {
	Version      string                        `json:"version"`
	ReleaseDate  string                        `json:"release_date"`
	ReleaseNotes string                        `json:"release_notes"`
	Platforms    map[string]PlatformUpdateInfo `json:"platforms"`
}

func (a *App) getB2Credentials() (string, string, string) {
	keyID := os.Getenv("B2_READ_KEY_ID")
	appKey := os.Getenv("B2_READ_APP_KEY")
	bucketName := os.Getenv("B2_BUCKET_NAME")

	if keyID != "" && appKey != "" && bucketName != "" {
		return keyID, appKey, bucketName
	}

	var config struct {
		Info struct {
			B2ReadKeyId   string `json:"b2ReadKeyId"`
			B2ReadAppKey  string `json:"b2ReadAppKey"`
			B2BucketName  string `json:"b2BucketName"`
		} `json:"info"`
	}
	if err := json.Unmarshal(wailsJSON, &config); err == nil {
		if keyID == "" {
			keyID = config.Info.B2ReadKeyId
		}
		if appKey == "" {
			appKey = config.Info.B2ReadAppKey
		}
		if bucketName == "" {
			bucketName = config.Info.B2BucketName
		}
	}
	return keyID, appKey, bucketName
}

type b2AuthResponse struct {
	AuthorizationToken string `json:"authorizationToken"`
	ApiInfo            struct {
		StorageApi struct {
			DownloadUrl string `json:"downloadUrl"`
		} `json:"storageApi"`
	} `json:"apiInfo"`
}

func (a *App) authorizeB2() (*b2AuthResponse, error) {
	keyID, appKey, _ := a.getB2Credentials()
	if keyID == "" || appKey == "" {
		return nil, fmt.Errorf("b2 credentials not found in wails.json")
	}

	req, err := http.NewRequest("GET", "https://api.backblazeb2.com/b2api/v3/b2_authorize_account", nil)
	if err != nil {
		return nil, err
	}
	req.SetBasicAuth(keyID, appKey)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to authorize b2: %d", resp.StatusCode)
	}

	var auth b2AuthResponse
	if err := json.NewDecoder(resp.Body).Decode(&auth); err != nil {
		return nil, err
	}
	return &auth, nil
}

func reportProgress(progress func(string), msg string) {
	if progress != nil {
		progress(msg)
	}
}

// CheckForAppUpdates fetches the latest version info and returns it if a newer version is available.
func (a *App) CheckForAppUpdates() (*UpdateInfo, error) {
	return a.checkForAppUpdatesWithProgress(nil)
}

func (a *App) checkForAppUpdatesWithProgress(progress func(string)) (*UpdateInfo, error) {
	currentVersion := a.GetVersion()
	if simVer := os.Getenv("MUNDUS_SIMULATED_VERSION"); simVer != "" {
		currentVersion = simVer
	}
	reportProgress(progress, "Checking local application version...")
	time.Sleep(200 * time.Millisecond)
	reportProgress(progress, fmt.Sprintf("Local version: %s", currentVersion))
	time.Sleep(200 * time.Millisecond)

	if currentVersion == "dev" && os.Getenv("MUNDUS_FORCE_UPDATE_CHECK") != "1" {
		reportProgress(progress, "Development mode detected. Skipping update check.")
		return nil, nil
	}

	keyID, appKey, _ := a.getB2Credentials()
	var info *UpdateInfo
	var err error

	if buildconfig.IsCloudflareCDN() {
		reportProgress(progress, "Checking for updates via Cloudflare CDN...")
		updateURL := fmt.Sprintf("%s/latest-version.json", strings.TrimSuffix(buildconfig.GetReleasesURL(), "/"))
		req, errReq := http.NewRequest("GET", updateURL, nil)
		if errReq == nil {
			resp, errResp := http.DefaultClient.Do(req)
			if errResp == nil && resp.StatusCode == http.StatusOK {
				var decodedInfo UpdateInfo
				if errDec := json.NewDecoder(resp.Body).Decode(&decodedInfo); errDec == nil {
					info = &decodedInfo
					reportProgress(progress, fmt.Sprintf("Retrieved latest version manifest: %s", info.Version))
				}
				resp.Body.Close()
			} else if errResp != nil {
				err = errResp
			}
		} else {
			err = errReq
		}

		if info == nil && buildconfig.GetLegacyReleasesURL() != "" && buildconfig.GetLegacyReleasesURL() != buildconfig.GetReleasesURL() {
			legacyUpdateURL := fmt.Sprintf("%s/latest-version.json", strings.TrimSuffix(buildconfig.GetLegacyReleasesURL(), "/"))
			if reqLegacy, errReqLegacy := http.NewRequest("GET", legacyUpdateURL, nil); errReqLegacy == nil {
				if respLegacy, errRespLegacy := http.DefaultClient.Do(reqLegacy); errRespLegacy == nil {
					if respLegacy.StatusCode == http.StatusOK {
						var decodedInfo UpdateInfo
						if errDec := json.NewDecoder(respLegacy.Body).Decode(&decodedInfo); errDec == nil {
							info = &decodedInfo
							reportProgress(progress, fmt.Sprintf("Retrieved latest version manifest from legacy host: %s", info.Version))
						}
					}
					respLegacy.Body.Close()
				}
			}
		}

		if info == nil {
			reportProgress(progress, "CDN check failed. Using GitLab Releases API fallback...")
			time.Sleep(200 * time.Millisecond)
			info, err = a.checkGitLabUpdatesWithProgress(progress)
		}
	} else if keyID == "" || appKey == "" {
		reportProgress(progress, "B2 credentials not configured. Using GitLab Releases API fallback...")
		time.Sleep(200 * time.Millisecond)
		info, err = a.checkGitLabUpdatesWithProgress(progress)
	} else {
		reportProgress(progress, "Authenticating with Backblaze B2...")
		time.Sleep(200 * time.Millisecond)
		var auth *b2AuthResponse
		auth, err = a.authorizeB2()
		if err != nil {
			reportProgress(progress, fmt.Sprintf("B2 authorization failed: %v. Using GitLab Releases API fallback...", err))
			time.Sleep(200 * time.Millisecond)
			info, err = a.checkGitLabUpdatesWithProgress(progress)
		} else {
			_, _, bucketName := a.getB2Credentials()
			updateURL := fmt.Sprintf("%s/file/%s/latest-version.json", auth.ApiInfo.StorageApi.DownloadUrl, bucketName)
			reportProgress(progress, "Fetching latest release manifest from B2 bucket...")
			
			req, errReq := http.NewRequest("GET", updateURL, nil)
			if errReq != nil {
				return nil, errReq
			}
			req.Header.Set("Authorization", auth.AuthorizationToken)

			resp, errResp := http.DefaultClient.Do(req)
			if errResp != nil {
				return nil, fmt.Errorf("failed to fetch update info: %w", errResp)
			}
			defer resp.Body.Close()

			if resp.StatusCode != http.StatusOK {
				return nil, fmt.Errorf("unexpected status code: %d", resp.StatusCode)
			}

			var decodedInfo UpdateInfo
			if errDec := json.NewDecoder(resp.Body).Decode(&decodedInfo); errDec != nil {
				return nil, fmt.Errorf("failed to decode update info: %w", errDec)
			}
			info = &decodedInfo
			reportProgress(progress, fmt.Sprintf("Retrieved latest version manifest: %s", info.Version))
			time.Sleep(200 * time.Millisecond)
		}
	}

	if err != nil {
		return nil, err
	}

	if info == nil {
		reportProgress(progress, "No release information retrieved.")
		return nil, nil
	}

	reportProgress(progress, "Comparing versions...")
	time.Sleep(200 * time.Millisecond)

	// semver requires "v" prefix
	vCurrent := currentVersion
	if !strings.HasPrefix(vCurrent, "v") {
		vCurrent = "v" + vCurrent
	}
	vLatest := info.Version
	if !strings.HasPrefix(vLatest, "v") {
		vLatest = "v" + vLatest
	}

	if semver.Compare(vLatest, vCurrent) > 0 {
		reportProgress(progress, fmt.Sprintf("New version available: %s", info.Version))
		time.Sleep(200 * time.Millisecond)
		return info, nil
	}

	reportProgress(progress, "App is up to date.")
	time.Sleep(200 * time.Millisecond)
	return nil, nil
}

func (a *App) checkGitLabUpdates() (*UpdateInfo, error) {
	info, err := a.checkGitLabUpdatesWithProgress(nil)
	if err != nil {
		return nil, err
	}
	if info == nil {
		return nil, nil
	}

	currentVersion := a.GetVersion()
	if simVer := os.Getenv("MUNDUS_SIMULATED_VERSION"); simVer != "" {
		currentVersion = simVer
	}
	if currentVersion == "dev" && os.Getenv("MUNDUS_FORCE_UPDATE_CHECK") != "1" {
		return nil, nil
	}

	vCurrent := currentVersion
	if !strings.HasPrefix(vCurrent, "v") {
		vCurrent = "v" + vCurrent
	}
	vLatest := info.Version
	if !strings.HasPrefix(vLatest, "v") {
		vLatest = "v" + vLatest
	}

	if semver.Compare(vLatest, vCurrent) > 0 {
		return info, nil
	}
	return nil, nil
}

func (a *App) checkGitLabUpdatesWithProgress(progress func(string)) (*UpdateInfo, error) {
	reportProgress(progress, "Contacting GitLab Releases API...")
	req, err := http.NewRequest("GET", "https://gitlab.com/api/v4/projects/bherville%2Fmundus/releases/permalink/latest", nil)
	if err != nil {
		return nil, err
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch gitlab release: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		reportProgress(progress, fmt.Sprintf("No latest release found on GitLab (status: %d)", resp.StatusCode))
		return nil, nil // No release found or error
	}

	var release struct {
		TagName     string `json:"tag_name"`
		ReleasedAt  string `json:"released_at"`
		Description string `json:"description"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&release); err != nil {
		return nil, err
	}

	reportProgress(progress, fmt.Sprintf("Retrieved latest release tag from GitLab: %s", release.TagName))
	time.Sleep(200 * time.Millisecond)

	return &UpdateInfo{
		Version:      release.TagName,
		ReleaseDate:  release.ReleasedAt,
		ReleaseNotes: release.Description,
		Platforms: map[string]PlatformUpdateInfo{
			"windows-amd64": {
				Filename: "MundusSetup.exe",
				Checksum: "", 
			},
		},
	}, nil
}

// QueueAppUpdateCheck adds a task to the queue to check for application updates.
func (a *App) QueueAppUpdateCheck() error {
	if a.queuem == nil {
		return fmt.Errorf("queue manager not initialized")
	}
	a.queuem.Add(queue.TypeUpdateCheck, "Checking App Version", func(ctx context.Context, setName func(string), progress func(string)) error {
		info, err := a.checkForAppUpdatesWithProgress(progress)
		if err != nil {
			return err
		}
		if info != nil {
			wailsruntime.EventsEmit(a.ctx, "app-update-found", info)
		} else {
			wailsruntime.EventsEmit(a.ctx, "app-update-not-found", nil)
		}
		return nil
	})
	return nil
}

// ApplyAppUpdate downloads the update and applies it depending on the OS.
func (a *App) ApplyAppUpdate(info UpdateInfo) error {
	if runtime.GOOS == "linux" {
		if buildconfig.IsCloudflareCDN() {
			platformKey := "linux-amd64"
			if _, err := exec.LookPath("dpkg"); err == nil {
				platformKey = "linux-amd64-deb"
			} else if _, err := exec.LookPath("rpm"); err == nil {
				platformKey = "linux-amd64-rpm"
			}
			if platformInfo, ok := info.Platforms[platformKey]; ok {
				downloadURL := fmt.Sprintf("%s/%s", strings.TrimSuffix(buildconfig.GetReleasesURL(), "/"), platformInfo.Filename)
				wailsruntime.BrowserOpenURL(a.ctx, downloadURL)
				return nil
			}
		}

		// Fallback to gitlab release page
		url := fmt.Sprintf("https://gitlab.com/bherville/mundus/-/releases/v%s", info.Version)
		wailsruntime.BrowserOpenURL(a.ctx, url)
		return nil
	}

	if runtime.GOOS == "darwin" {
		preferredKeys := []string{"darwin-amd64", "darwin-amd64-zip", "darwin-arm64"}
		if runtime.GOARCH == "arm64" {
			preferredKeys = []string{"darwin-arm64", "darwin-arm64-zip", "darwin-universal", "darwin-universal-zip"}
		}

		if buildconfig.IsCloudflareCDN() {
			for _, key := range preferredKeys {
				if platformInfo, ok := info.Platforms[key]; ok {
					downloadURL := fmt.Sprintf("%s/%s", strings.TrimSuffix(buildconfig.GetReleasesURL(), "/"), platformInfo.Filename)
					wailsruntime.BrowserOpenURL(a.ctx, downloadURL)
					return nil
				}
			}
		}

		url := fmt.Sprintf("https://gitlab.com/bherville/apps/mundus/-/releases/v%s", info.Version)
		wailsruntime.BrowserOpenURL(a.ctx, url)
		return nil
	}

	if runtime.GOOS == "windows" {
		platformKey := "windows-amd64"
		platformInfo, ok := info.Platforms[platformKey]
		if !ok {
			return fmt.Errorf("no update found for platform %s", platformKey)
		}

		// Download the setup file
		tempDir := os.TempDir()
		setupPath := filepath.Join(tempDir, "MundusSetup.exe")

		wailsruntime.EventsEmit(a.ctx, "app-update-progress", "Downloading update...")
		
		var downloadURL string
		var auth *b2AuthResponse
		var errAuth error

		if buildconfig.IsCloudflareCDN() {
			downloadURL = fmt.Sprintf("%s/%s", strings.TrimSuffix(buildconfig.GetReleasesURL(), "/"), platformInfo.Filename)
		} else {
			auth, errAuth = a.authorizeB2()
			if errAuth != nil {
				// Fallback to gitlab download
				downloadURL = fmt.Sprintf("https://gitlab.com/bherville/mundus/-/releases/%s/downloads/%s", info.Version, platformInfo.Filename)
			} else {
				_, _, bucketName := a.getB2Credentials()
				downloadURL = fmt.Sprintf("%s/file/%s/%s", auth.ApiInfo.StorageApi.DownloadUrl, bucketName, platformInfo.Filename)
			}
		}

		req, err := http.NewRequest("GET", downloadURL, nil)
		if err != nil {
			return err
		}
		if auth != nil && !buildconfig.IsCloudflareCDN() {
			req.Header.Set("Authorization", auth.AuthorizationToken)
		}

		resp, err := http.DefaultClient.Do(req)
		if (err != nil || resp.StatusCode != http.StatusOK) && buildconfig.IsCloudflareCDN() && buildconfig.GetLegacyReleasesURL() != "" && buildconfig.GetLegacyReleasesURL() != buildconfig.GetReleasesURL() {
			if resp != nil {
				resp.Body.Close()
			}
			legacyDownloadURL := fmt.Sprintf("%s/%s", strings.TrimSuffix(buildconfig.GetLegacyReleasesURL(), "/"), platformInfo.Filename)
			if legacyReq, legacyErr := http.NewRequest("GET", legacyDownloadURL, nil); legacyErr == nil {
				if legacyResp, errResp := http.DefaultClient.Do(legacyReq); errResp == nil && legacyResp.StatusCode == http.StatusOK {
					resp = legacyResp
					err = nil
				} else if legacyResp != nil {
					resp = legacyResp
				}
			}
		}
		if err != nil {
			return fmt.Errorf("failed to download update: %w", err)
		}
		defer resp.Body.Close()

		if resp.StatusCode != http.StatusOK {
			return fmt.Errorf("failed to download update, status code: %d", resp.StatusCode)
		}

		out, err := os.Create(setupPath)
		if err != nil {
			return fmt.Errorf("failed to create temp file: %w", err)
		}

		// We could calculate sha256 while downloading
		hasher := sha256.New()
		writer := io.MultiWriter(out, hasher)

		_, err = io.Copy(writer, resp.Body)
		out.Close()
		if err != nil {
			return fmt.Errorf("failed to write update: %w", err)
		}

		actualHash := fmt.Sprintf("%x", hasher.Sum(nil))
		if platformInfo.Checksum != "" && actualHash != platformInfo.Checksum {
			return fmt.Errorf("checksum mismatch: expected %s, got %s", platformInfo.Checksum, actualHash)
		}

		wailsruntime.EventsEmit(a.ctx, "app-update-progress", "Installing update silently... Mundus will restart automatically.")

		// Launch the installer using cmd.exe so ShellExecute triggers the UAC prompt
		cmd := exec.Command("cmd.exe", "/c", "start", "", setupPath, "/S", "/RUN")
		hideWindow(cmd)
		if err := cmd.Start(); err != nil {
			return fmt.Errorf("failed to start installer: %w", err)
		}

		// Exit the current app so installer can overwrite files
		os.Exit(0)
		return nil
	}

	return fmt.Errorf("unsupported operating system for automatic updates")
}
