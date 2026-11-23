package backup

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"time"
)

// BackupMeta contains metadata about a backup or sync revision.
type BackupMeta struct {
	Filename         string    `json:"filename"`
	Size             int64     `json:"size"`
	CreatedAt        time.Time `json:"created_at"`
	Location         string    `json:"location,omitempty"`          // "local", "cloud", "synced"
	Destinations     []string  `json:"destinations,omitempty"`      // Destination IDs ("local", dest.ID) holding this snapshot
	Providers        []string  `json:"providers,omitempty"`         // Human/provider labels e.g. ["local", "gdrive", "azure"]
	Encrypted        bool      `json:"encrypted"`
	IncludedSections []string  `json:"included_sections,omitempty"`
	DeviceName       string    `json:"device_name,omitempty"`
	Revision         int64     `json:"revision,omitempty"`
}

// Storage defines the interface for a backup storage backend.
type Storage interface {
	// List returns metadata for all backups in the storage.
	List() ([]BackupMeta, error)
	// Write streams data to a new backup file.
	Write(name string, data io.Reader) error
	// Read opens a backup file for reading. Must be closed by caller.
	Read(filename string) (io.ReadCloser, error)
	// Delete removes a backup file.
	Delete(filename string) error
	// GetPath returns the underlying file path if applicable.
	GetPath(filename string) string
	// GetStorageLocation returns the URI and type ("local" or "url") of the storage root.
	GetStorageLocation() (string, string)
}

// LocalStorage implements Storage for the local filesystem.
type LocalStorage struct {
	baseDir string
}

// NewLocalStorage creates a new LocalStorage.
func NewLocalStorage(baseDir string) (*LocalStorage, error) {
	if err := os.MkdirAll(baseDir, 0755); err != nil {
		return nil, fmt.Errorf("failed to create backup directory: %w", err)
	}
	return &LocalStorage{baseDir: baseDir}, nil
}

// List returns metadata for all backups in the local directory.
func (s *LocalStorage) List() ([]BackupMeta, error) {
	var backups []BackupMeta

	entries, err := os.ReadDir(s.baseDir)
	if err != nil {
		return nil, fmt.Errorf("failed to read backup directory: %w", err)
	}

	for _, entry := range entries {
		if entry.IsDir() || filepath.Ext(entry.Name()) != ".zip" {
			continue
		}

		info, err := entry.Info()
		if err != nil {
			continue
		}

		backups = append(backups, BackupMeta{
			Filename:  entry.Name(),
			Size:      info.Size(),
			CreatedAt: info.ModTime(),
		})
	}

	return backups, nil
}

// Write streams data to a new backup zip file.
func (s *LocalStorage) Write(name string, data io.Reader) error {
	path := filepath.Join(s.baseDir, name)
	// Restrict backup file permissions to owner-only (0600) to protect embedded credentials and sensitive player variables
	file, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, 0600)
	if err != nil {
		return fmt.Errorf("failed to open backup file for writing: %w", err)
	}
	defer file.Close()

	_, err = io.Copy(file, data)
	if err != nil {
		return fmt.Errorf("failed to write backup data: %w", err)
	}

	return nil
}

// Read opens a backup file for reading.
func (s *LocalStorage) Read(filename string) (io.ReadCloser, error) {
	path := filepath.Join(s.baseDir, filename)
	return os.Open(path)
}

// Delete removes a backup file.
func (s *LocalStorage) Delete(filename string) error {
	path := filepath.Join(s.baseDir, filename)
	return os.Remove(path)
}

// GetPath returns the full path to a backup file.
func (s *LocalStorage) GetPath(filename string) string {
	return filepath.Join(s.baseDir, filename)
}

// GetStorageLocation returns the base directory path.
func (s *LocalStorage) GetStorageLocation() (string, string) {
	return s.baseDir, "local"
}
