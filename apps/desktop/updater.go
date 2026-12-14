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
	"strconv"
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
			reportProgress(progress, "CDN check failed. Using GitHub Releases API fallback...")
			time.Sleep(200 * time.Millisecond)
			info, err = a.checkGitHubUpdatesWithProgress(progress)
		}
	} else if keyID == "" || appKey == "" {
		reportProgress(progress, "B2 credentials not configured. Using GitHub Releases API fallback...")
		time.Sleep(200 * time.Millisecond)
		info, err = a.checkGitHubUpdatesWithProgress(progress)
	} else {
		reportProgress(progress, "Authenticating with Backblaze B2...")
		time.Sleep(200 * time.Millisecond)
		var auth *b2AuthResponse
		auth, err = a.authorizeB2()
		if err != nil {
			reportProgress(progress, fmt.Sprintf("B2 authorization failed: %v. Using GitHub Releases API fallback...", err))
			time.Sleep(200 * time.Millisecond)
			info, err = a.checkGitHubUpdatesWithProgress(progress)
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

const (
	githubLatestReleaseAPIURL = "https://api.github.com/repos/bherville/mundus/releases/latest"
	githubReleaseBaseURL      = "https://github.com/bherville/mundus/releases"
)

type githubReleaseAsset struct {
	Name               string `json:"name"`
	BrowserDownloadURL string `json:"browser_download_url"`
}

type githubReleasePayload struct {
	TagName     string               `json:"tag_name"`
	PublishedAt string               `json:"published_at"`
	Body        string               `json:"body"`
	Assets      []githubReleaseAsset `json:"assets"`
}

func githubReleaseTagURL(version string) string {
	trimmed := strings.TrimPrefix(strings.TrimSpace(version), "v")
	return fmt.Sprintf("%s/tag/v%s", githubReleaseBaseURL, trimmed)
}

func githubReleaseDownloadURL(version, filename string) string {
	trimmed := strings.TrimPrefix(strings.TrimSpace(version), "v")
	return fmt.Sprintf("%s/download/v%s/%s", githubReleaseBaseURL, trimmed, filename)
}

func mapReleaseAssetToPlatformKey(filename string) string {
	switch {
	case filename == "MundusSetup.exe":
		return "windows-amd64"
	case filename == "mundus-windows-amd64.exe":
		return "windows-amd64-exe"
	case filename == "mundus-cli-windows-amd64.exe":
		return "windows-amd64-cli"
	case strings.HasPrefix(filename, "mundus-linux-") && strings.HasSuffix(filename, ".deb"):
		arch := strings.TrimSuffix(strings.TrimPrefix(filename, "mundus-linux-"), ".deb")
		if arch != "" {
			return fmt.Sprintf("linux-%s-deb", arch)
		}
	case strings.HasPrefix(filename, "mundus-linux-") && strings.HasSuffix(filename, ".rpm"):
		arch := strings.TrimSuffix(strings.TrimPrefix(filename, "mundus-linux-"), ".rpm")
		if arch != "" {
			return fmt.Sprintf("linux-%s-rpm", arch)
		}
	case strings.HasPrefix(filename, "mundus-cli-linux-"):
		arch := strings.TrimPrefix(filename, "mundus-cli-linux-")
		if arch != "" {
			return fmt.Sprintf("linux-%s-cli", arch)
		}
	case strings.HasPrefix(filename, "mundus-linux-"):
		arch := strings.TrimPrefix(filename, "mundus-linux-")
		if arch != "" {
			return fmt.Sprintf("linux-%s", arch)
		}
	case strings.HasPrefix(filename, "mundus-darwin-") && strings.HasSuffix(filename, ".dmg"):
		arch := strings.TrimSuffix(strings.TrimPrefix(filename, "mundus-darwin-"), ".dmg")
		if arch != "" {
			return fmt.Sprintf("darwin-%s", arch)
		}
	case strings.HasPrefix(filename, "mundus-darwin-") && strings.HasSuffix(filename, ".zip"):
		arch := strings.TrimSuffix(strings.TrimPrefix(filename, "mundus-darwin-"), ".zip")
		if arch != "" {
			return fmt.Sprintf("darwin-%s-zip", arch)
		}
	case strings.HasPrefix(filename, "mundus-cli-darwin-"):
		arch := strings.TrimPrefix(filename, "mundus-cli-darwin-")
		if arch != "" {
			return fmt.Sprintf("darwin-%s-cli", arch)
		}
	}
	return ""
}

func parseGitHubRelease(release githubReleasePayload) *UpdateInfo {
	platforms := make(map[string]PlatformUpdateInfo)
	for _, asset := range release.Assets {
		if strings.HasSuffix(asset.Name, ".sha256") || strings.HasSuffix(asset.Name, ".json") {
			continue
		}
		if key := mapReleaseAssetToPlatformKey(asset.Name); key != "" {
			platforms[key] = PlatformUpdateInfo{
				Filename: asset.Name,
				Checksum: "",
			}
		}
	}
	if _, ok := platforms["windows-amd64"]; !ok {
		platforms["windows-amd64"] = PlatformUpdateInfo{
			Filename: "MundusSetup.exe",
			Checksum: "",
		}
	}
	return &UpdateInfo{
		Version:      strings.TrimPrefix(strings.TrimSpace(release.TagName), "v"),
		ReleaseDate:  release.PublishedAt,
		ReleaseNotes: release.Body,
		Platforms:    platforms,
	}
}

func (a *App) checkGitHubUpdatesWithProgress(progress func(string)) (*UpdateInfo, error) {
	reportProgress(progress, "Contacting GitHub Releases API...")
	req, err := http.NewRequest("GET", githubLatestReleaseAPIURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "Mundus-Desktop")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch github release: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		reportProgress(progress, fmt.Sprintf("No latest release found on GitHub (status: %d)", resp.StatusCode))
		return nil, nil // No release found or error
	}

	var release githubReleasePayload
	if err := json.NewDecoder(resp.Body).Decode(&release); err != nil {
		return nil, err
	}

	reportProgress(progress, fmt.Sprintf("Retrieved latest release tag from GitHub: %s", release.TagName))
	time.Sleep(200 * time.Millisecond)

	return parseGitHubRelease(release), nil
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

		// Fallback to GitHub release page
		url := githubReleaseTagURL(info.Version)
		wailsruntime.BrowserOpenURL(a.ctx, url)
		return nil
	}

	if runtime.GOOS == "darwin" {
		return a.applyDarwinUpdate(info)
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

		if err := a.downloadUpdateFile(info, platformInfo, setupPath); err != nil {
			return err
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

func resolveDarwinAppBundlePath(execPath string) (string, bool) {
	if execPath == "" {
		return "", false
	}
	cleaned := filepath.Clean(execPath)
	if resolved, err := filepath.EvalSymlinks(cleaned); err == nil && resolved != "" {
		cleaned = resolved
	}

	dir := filepath.Dir(cleaned)
	for dir != "/" && dir != "." {
		if strings.HasSuffix(strings.ToLower(filepath.Base(dir)), ".app") {
			macOSDir := filepath.Join(dir, "Contents", "MacOS")
			rel, err := filepath.Rel(macOSDir, cleaned)
			if err == nil && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
				return dir, true
			}
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}
	return "", false
}

func selectDarwinUpdatePlatform(platforms map[string]PlatformUpdateInfo, goarch string) (*PlatformUpdateInfo, *PlatformUpdateInfo) {
	zipKeys := []string{"darwin-amd64-zip", "darwin-universal-zip", "darwin-arm64-zip"}
	browserKeys := []string{"darwin-amd64", "darwin-universal", "darwin-amd64-zip", "darwin-arm64"}
	if goarch == "arm64" {
		zipKeys = []string{"darwin-arm64-zip", "darwin-universal-zip"}
		browserKeys = []string{"darwin-arm64", "darwin-universal", "darwin-arm64-zip", "darwin-universal-zip"}
	}

	var zipInfo *PlatformUpdateInfo
	for _, k := range zipKeys {
		if p, ok := platforms[k]; ok {
			copyP := p
			zipInfo = &copyP
			break
		}
	}

	var browserInfo *PlatformUpdateInfo
	for _, k := range browserKeys {
		if p, ok := platforms[k]; ok {
			copyP := p
			browserInfo = &copyP
			break
		}
	}

	return zipInfo, browserInfo
}

func findExtractedAppBundle(extractDir string) (string, error) {
	entries, err := os.ReadDir(extractDir)
	if err != nil {
		return "", fmt.Errorf("failed to read extracted update directory: %w", err)
	}

	var fallbackCandidate string
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		name := entry.Name()
		if !strings.HasSuffix(strings.ToLower(name), ".app") {
			continue
		}
		candidate := filepath.Join(extractDir, name)
		macOSDir := filepath.Join(candidate, "Contents", "MacOS")
		if info, statErr := os.Stat(macOSDir); statErr == nil && info.IsDir() {
			if strings.EqualFold(name, "Mundus.app") {
				return candidate, nil
			}
			if fallbackCandidate == "" {
				fallbackCandidate = candidate
			}
		}
	}

	if fallbackCandidate != "" {
		return fallbackCandidate, nil
	}
	return "", fmt.Errorf("no valid .app bundle found in extracted update archive")
}

func isDirWritable(dir string) bool {
	f, err := os.CreateTemp(dir, ".mundus-update-probe-*")
	if err != nil {
		return false
	}
	name := f.Name()
	_ = f.Close()
	_ = os.Remove(name)
	return true
}

func (a *App) downloadUpdateFile(info UpdateInfo, platformInfo PlatformUpdateInfo, destPath string) error {
	var downloadURL string
	var auth *b2AuthResponse
	var errAuth error

	if buildconfig.IsCloudflareCDN() {
		downloadURL = fmt.Sprintf("%s/%s", strings.TrimSuffix(buildconfig.GetReleasesURL(), "/"), platformInfo.Filename)
	} else {
		auth, errAuth = a.authorizeB2()
		if errAuth != nil {
			downloadURL = githubReleaseDownloadURL(info.Version, platformInfo.Filename)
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

	out, err := os.Create(destPath)
	if err != nil {
		return fmt.Errorf("failed to create temp file: %w", err)
	}

	hasher := sha256.New()
	writer := io.MultiWriter(out, hasher)

	_, err = io.Copy(writer, resp.Body)
	out.Close()
	if err != nil {
		return fmt.Errorf("failed to write update: %w", err)
	}

	actualHash := fmt.Sprintf("%x", hasher.Sum(nil))
	if platformInfo.Checksum != "" && !strings.EqualFold(actualHash, platformInfo.Checksum) {
		return fmt.Errorf("checksum mismatch: expected %s, got %s", platformInfo.Checksum, actualHash)
	}

	return nil
}

func (a *App) applyDarwinUpdate(info UpdateInfo) error {
	zipInfo, browserInfo := selectDarwinUpdatePlatform(info.Platforms, runtime.GOARCH)

	openFallback := func() {
		if buildconfig.IsCloudflareCDN() && browserInfo != nil {
			downloadURL := fmt.Sprintf("%s/%s", strings.TrimSuffix(buildconfig.GetReleasesURL(), "/"), browserInfo.Filename)
			wailsruntime.BrowserOpenURL(a.ctx, downloadURL)
			return
		}
		url := githubReleaseTagURL(info.Version)
		wailsruntime.BrowserOpenURL(a.ctx, url)
	}

	exePath, exeErr := os.Executable()
	bundlePath, inBundle := resolveDarwinAppBundlePath(exePath)
	canSelfReplace := zipInfo != nil &&
		exeErr == nil &&
		inBundle &&
		!strings.Contains(bundlePath, "/AppTranslocation/") &&
		isDirWritable(filepath.Dir(bundlePath))

	if !canSelfReplace {
		openFallback()
		return nil
	}

	stagingDir, err := os.MkdirTemp("", "mundus-update-*")
	if err != nil {
		return fmt.Errorf("failed to create update staging directory: %w", err)
	}
	cleanupStaging := true
	defer func() {
		if cleanupStaging {
			_ = os.RemoveAll(stagingDir)
		}
	}()

	zipPath := filepath.Join(stagingDir, "update.zip")
	extractDir := filepath.Join(stagingDir, "extracted")
	if err := os.MkdirAll(extractDir, 0755); err != nil {
		return fmt.Errorf("failed to create extraction directory: %w", err)
	}

	wailsruntime.EventsEmit(a.ctx, "app-update-progress", "Downloading update...")
	if err := a.downloadUpdateFile(info, *zipInfo, zipPath); err != nil {
		return err
	}

	wailsruntime.EventsEmit(a.ctx, "app-update-progress", "Extracting update...")
	if output, err := exec.Command("/usr/bin/ditto", "-x", "-k", zipPath, extractDir).CombinedOutput(); err != nil {
		return fmt.Errorf("failed to extract macOS update archive: %w (%s)", err, strings.TrimSpace(string(output)))
	}

	newAppPath, err := findExtractedAppBundle(extractDir)
	if err != nil {
		return err
	}

	wailsruntime.EventsEmit(a.ctx, "app-update-progress", "Installing update... Mundus will restart automatically.")

	const swapScript = `
PID="$1"
TARGET="$2"
NEW_APP="$3"
STAGING="$4"
BACKUP="${TARGET}.update-bak"
i=0
while kill -0 "$PID" 2>/dev/null && [ "$i" -lt 75 ]; do
  sleep 0.2
  i=$((i + 1))
done
rm -rf "$BACKUP"
if mv "$TARGET" "$BACKUP"; then
  if mv "$NEW_APP" "$TARGET"; then
    rm -rf "$BACKUP"
  else
    mv "$BACKUP" "$TARGET"
    rm -rf "$STAGING"
    exit 1
  fi
else
  rm -rf "$STAGING"
  exit 1
fi
xattr -dr com.apple.quarantine "$TARGET" 2>/dev/null || true
rm -rf "$STAGING"
open "$TARGET"
`

	cmd := exec.Command("/bin/sh", "-c", swapScript, "_", strconv.Itoa(os.Getpid()), bundlePath, newAppPath, stagingDir)
	if err := cmd.Start(); err != nil {
		return fmt.Errorf("failed to launch macOS update installer: %w", err)
	}
	cleanupStaging = false

	os.Exit(0)
	return nil
}
