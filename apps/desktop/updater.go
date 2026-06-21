package main

import (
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

	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
	"golang.org/x/mod/semver"
)

type PlatformUpdateInfo struct {
	URL      string `json:"url"`
	Checksum string `json:"checksum"`
}

type UpdateInfo struct {
	Version      string                        `json:"version"`
	ReleaseDate  string                        `json:"release_date"`
	ReleaseNotes string                        `json:"release_notes"`
	Platforms    map[string]PlatformUpdateInfo `json:"platforms"`
}

func (a *App) getUpdateBaseURL() string {
	var config struct {
		Info struct {
			UpdateBaseUrl string `json:"updateBaseUrl"`
		} `json:"info"`
	}
	if err := json.Unmarshal(wailsJSON, &config); err == nil && config.Info.UpdateBaseUrl != "" {
		return config.Info.UpdateBaseUrl
	}
	return "https://f004.backblazeb2.com/file/mundus-releases" // default fallback
}

// CheckForAppUpdates fetches the latest version info and returns it if a newer version is available.
func (a *App) CheckForAppUpdates() (*UpdateInfo, error) {
	baseUrl := a.getUpdateBaseURL()
	updateURL := strings.TrimRight(baseUrl, "/") + "/latest-version.json"
	
	resp, err := http.Get(updateURL)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch update info: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("unexpected status code: %d", resp.StatusCode)
	}

	var info UpdateInfo
	if err := json.NewDecoder(resp.Body).Decode(&info); err != nil {
		return nil, fmt.Errorf("failed to decode update info: %w", err)
	}

	currentVersion := a.GetVersion()
	if currentVersion == "dev" {
		// In dev mode, we might want to test updates. For now, pretend no update to avoid dev annoyance,
		// or log it. Let's just return nil.
		// return &info, nil // Uncomment to test in dev
		return nil, nil
	}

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
		return &info, nil
	}

	return nil, nil
}

// ApplyAppUpdate downloads the update and applies it depending on the OS.
func (a *App) ApplyAppUpdate(info UpdateInfo) error {
	if runtime.GOOS == "linux" {
		// Open browser to the URL containing the downloads
		// Based on user feedback, we use a browser fallback for linux
		url := fmt.Sprintf("https://gitlab.com/bherville/mundus/-/releases/v%s", info.Version)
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
		
		resp, err := http.Get(platformInfo.URL)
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

		wailsruntime.EventsEmit(a.ctx, "app-update-progress", "Installing update...")

		// Launch the installer
		cmd := exec.Command(setupPath)
		if err := cmd.Start(); err != nil {
			return fmt.Errorf("failed to start installer: %w", err)
		}

		// Exit the current app so installer can overwrite files
		os.Exit(0)
		return nil
	}

	return fmt.Errorf("unsupported operating system for automatic updates")
}
