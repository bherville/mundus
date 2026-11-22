package backup

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/store"
)

const socialIdentityArchiveEntry = ".mundus_identity.json"

// SocialIdentityBackup stores the user's social profile identity inside backup archives.
type SocialIdentityBackup struct {
	UserID      string `json:"user_id"`
	Handle      string `json:"handle"`
	DisplayName string `json:"display_name"`
	Email       string `json:"email,omitempty"`
	PrivacyMode string `json:"privacy_mode"`
	Token       string `json:"token"`
}

// Manager coordinates backup operations.
type Manager struct {
	storer        store.LocalStorer
	accountClient *account.Client
}

// NewManager creates a new backup Manager.
func NewManager(storer store.LocalStorer) *Manager {
	return &Manager{
		storer: storer,
	}
}

// SetAccountClient configures the shared Mundus Account client used to fetch cloud backup tokens.
func (m *Manager) SetAccountClient(client *account.Client) {
	m.accountClient = client
}

// getStorage initializes and returns the current Storage backend based on config.
func (m *Manager) getStorage() (Storage, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to read config: %w", err)
	}

	activeContext := m.storer.GetActiveContext()
	if activeContext == "" {
		activeContext = "Default"
	}

	switch cfg.CloudProvider {
	case "gdrive":
		prefix := cfg.CloudBackupPrefix
		if prefix == "" {
			prefix = "MundusBackups"
		}
		prefix += "/" + activeContext
		return NewGDriveStorageWithAccount(context.Background(), m.storer, m.accountClient, prefix)
	case "s3":
		prefix := cfg.CloudBackupPrefix
		if prefix != "" {
			prefix += "/" + activeContext
		} else {
			prefix = activeContext
		}
		return NewS3Storage(context.Background(), cfg.S3Config, prefix)
	default:
		backupPath := cfg.BackupPath
		if backupPath == "" {
			homeDir, err := os.UserHomeDir()
			if err != nil {
				return nil, fmt.Errorf("could not determine home directory: %w", err)
			}
			backupPath = filepath.Join(homeDir, ".mundus", "backups")
		}

		backupPath = filepath.Join(backupPath, activeContext)
		return NewLocalStorage(backupPath)
	}
}

// GetBackupPath returns the resolved backup directory path, if applicable.
func (m *Manager) GetBackupPath() (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", fmt.Errorf("failed to read config: %w", err)
	}

	if cfg.CloudProvider == "s3" || cfg.CloudProvider == "gdrive" {
		return "", fmt.Errorf("cloud providers do not have a local backup directory")
	}

	activeContext := m.storer.GetActiveContext()
	if activeContext == "" {
		activeContext = "Default"
	}

	backupPath := cfg.BackupPath
	if backupPath == "" {
		homeDir, err := os.UserHomeDir()
		if err != nil {
			return "", fmt.Errorf("could not determine home directory: %w", err)
		}
		backupPath = filepath.Join(homeDir, ".mundus", "backups")
	}

	backupPath = filepath.Join(backupPath, activeContext)
	return backupPath, nil
}

// GetStorageLocation returns the location URI and type ("local" or "url") for the current backend.
func (m *Manager) GetStorageLocation() (string, string, error) {
	storage, err := m.getStorage()
	if err != nil {
		return "", "", err
	}
	loc, typ := storage.GetStorageLocation()
	return loc, typ, nil
}

// getSavedVariablesPath resolves the SavedVariables path.
func (m *Manager) getSavedVariablesPath() (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", err
	}

	activeContext := m.storer.GetActiveContext()
	ctx, ok := cfg.Contexts[activeContext]
	if !ok {
		return "", fmt.Errorf("active context not found: %s", activeContext)
	}

	svPath := ctx.SavedVariablesPath
	if svPath == "" && ctx.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(ctx.AddonPath), "SavedVariables")
	}

	if svPath == "" {
		return "", fmt.Errorf("SavedVariables path is not configured")
	}

	return svPath, nil
}

// CreateBackup creates a new backup of the SavedVariables directory.
func (m *Manager) CreateBackup(name string) error {
	svPath, err := m.getSavedVariablesPath()
	if err != nil {
		return err
	}

	if name == "" {
		name = fmt.Sprintf("savedvars_%s.zip", time.Now().Format("20060102_150405"))
	}
	if !strings.HasSuffix(name, ".zip") {
		name += ".zip"
	}

	logger.Infof("Starting creation of backup: %s", name)

	// Buffer the zip in memory (SavedVariables is usually small enough, ~10-50MB)
	// If it gets too large, we could write to a temp file first, then use storage.Write.
	var buf bytes.Buffer
	zipWriter := zip.NewWriter(&buf)

	err = filepath.Walk(svPath, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}

		relPath, err := filepath.Rel(svPath, path)
		if err != nil {
			return err
		}

		if relPath == "." {
			return nil
		}

		header, err := zip.FileInfoHeader(info)
		if err != nil {
			return err
		}

		// Use forward slashes for ZIP paths
		header.Name = filepath.ToSlash(relPath)

		if info.IsDir() {
			header.Name += "/"
		} else {
			header.Method = zip.Deflate
		}

		writer, err := zipWriter.CreateHeader(header)
		if err != nil {
			return err
		}

		if !info.IsDir() {
			logger.Debugf("Adding file to backup: %s", relPath)
			file, err := os.Open(path)
			if err != nil {
				return err
			}
			defer file.Close()
			_, err = io.Copy(writer, file)
			if err != nil {
				return err
			}
		}

		return nil
	})

	if err != nil {
		return fmt.Errorf("failed to zip SavedVariables: %w", err)
	}

	// Embed social identity metadata if configured
	if cfg, err := m.storer.GetConfig(); err == nil && cfg.SocialToken != "" && cfg.SocialHandle != "" {
		idBackup := SocialIdentityBackup{
			UserID:      cfg.SocialUserID,
			Handle:      cfg.SocialHandle,
			DisplayName: cfg.SocialDisplayName,
			Email:       cfg.SocialEmail,
			PrivacyMode: cfg.SocialPrivacyMode,
			Token:       cfg.SocialToken,
		}
		if data, err := json.MarshalIndent(idBackup, "", "  "); err == nil {
			header := &zip.FileHeader{
				Name:   socialIdentityArchiveEntry,
				Method: zip.Deflate,
			}
			header.SetModTime(time.Now())
			if w, err := zipWriter.CreateHeader(header); err == nil {
				_, _ = w.Write(data)
			}
		}
	}

	if err := zipWriter.Close(); err != nil {
		return fmt.Errorf("failed to finalize zip: %w", err)
	}

	logger.Infof("Successfully generated backup archive, writing to storage...")

	storage, err := m.getStorage()
	if err != nil {
		return err
	}

	return storage.Write(name, &buf)
}

// ListBackups returns all available backups, sorted newest first.
func (m *Manager) ListBackups() ([]BackupMeta, error) {
	storage, err := m.getStorage()
	if err != nil {
		return nil, err
	}

	backups, err := storage.List()
	if err != nil {
		return nil, err
	}

	sort.Slice(backups, func(i, j int) bool {
		return backups[i].CreatedAt.After(backups[j].CreatedAt)
	})

	return backups, nil
}

// RestoreBackup restores a backup, overwriting current SavedVariables.
func (m *Manager) RestoreBackup(filename string) error {
	logger.Infof("Starting restore of backup: %s", filename)
	storage, err := m.getStorage()
	if err != nil {
		return err
	}

	svPath, err := m.getSavedVariablesPath()
	if err != nil {
		return err
	}

	// For LocalStorage, we can just use the underlying path to open zip.
	// For a purely stream-based approach, we'd need to copy to a temp file first,
	// because archive/zip requires an io.ReaderAt.
	zipPath := storage.GetPath(filename)
	if zipPath == "" {
		// Fallback for non-local storage: copy to temp file
		tempFile, err := os.CreateTemp("", "restore-*.zip")
		if err != nil {
			return err
		}
		defer os.Remove(tempFile.Name())
		defer tempFile.Close()

		rc, err := storage.Read(filename)
		if err != nil {
			return err
		}
		defer rc.Close()

		if _, err := io.Copy(tempFile, rc); err != nil {
			return err
		}
		zipPath = tempFile.Name()
	}

	zr, err := zip.OpenReader(zipPath)
	if err != nil {
		return fmt.Errorf("failed to open zip reader: %w", err)
	}
	defer zr.Close()

	// Clear existing contents of SavedVariables directory (optional safety feature: rename it first)
	// For now, we will just delete everything inside it, to ensure a clean restore.
	entries, err := os.ReadDir(svPath)
	if err == nil {
		for _, entry := range entries {
			os.RemoveAll(filepath.Join(svPath, entry.Name()))
		}
	}

	for _, file := range zr.File {
		if file.Name == socialIdentityArchiveEntry {
			// Restore social identity into config if current config has no SocialToken
			if cfg, err := m.storer.GetConfig(); err == nil && cfg.SocialToken == "" {
				if rc, err := file.Open(); err == nil {
					var idBackup SocialIdentityBackup
					if err := json.NewDecoder(rc).Decode(&idBackup); err == nil && idBackup.Token != "" {
						cfg.SocialUserID = idBackup.UserID
						cfg.SocialHandle = idBackup.Handle
						cfg.SocialDisplayName = idBackup.DisplayName
						cfg.SocialEmail = idBackup.Email
						cfg.SocialPrivacyMode = idBackup.PrivacyMode
						cfg.SocialToken = idBackup.Token
						cfg.SocialEnabled = true
						cfg.SocialProfileResetNotice = false
						if err := m.storer.SaveConfig(cfg); err == nil {
							logger.Infof("Restored social identity for @%s from backup archive", idBackup.Handle)
						}
					}
					_ = rc.Close()
				}
			}
			continue
		}

		fpath := filepath.Join(svPath, file.Name)

		// ZipSlip protection
		relPath, err := filepath.Rel(svPath, fpath)
		if err != nil || strings.HasPrefix(relPath, "..") {
			continue
		}

		if file.FileInfo().IsDir() {
			os.MkdirAll(fpath, file.Mode())
			continue
		}

		if err := os.MkdirAll(filepath.Dir(fpath), 0755); err != nil {
			return err
		}

		logger.Debugf("Restoring file: %s", file.Name)

		outFile, err := os.OpenFile(fpath, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, file.Mode())
		if err != nil {
			return err
		}

		rc, err := file.Open()
		if err != nil {
			outFile.Close()
			return err
		}

		_, err = io.Copy(outFile, rc)
		outFile.Close()
		rc.Close()

		if err != nil {
			return err
		}
	}

	logger.Infof("Successfully restored backup: %s", filename)
	return nil
}

// DeleteBackup removes a backup file.
func (m *Manager) DeleteBackup(filename string) error {
	storage, err := m.getStorage()
	if err != nil {
		return err
	}
	return storage.Delete(filename)
}
