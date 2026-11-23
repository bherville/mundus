package backup

import (
	"context"
	"fmt"
	"io"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/store"
	"google.golang.org/api/drive/v3"
	"google.golang.org/api/option"
)

// GDriveStorage implements Storage for Google Drive.
type GDriveStorage struct {
	srv      *drive.Service
	folderID string
}

// NewGDriveStorage creates a new GDriveStorage.
func NewGDriveStorage(ctx context.Context, storer store.LocalStorer, folderName string) (*GDriveStorage, error) {
	return NewGDriveStorageWithAccount(ctx, storer, nil, folderName)
}

// NewGDriveStorageWithAccount creates a new GDriveStorage using the provided Mundus Account client when available.
func NewGDriveStorageWithAccount(ctx context.Context, storer store.LocalStorer, accClient *account.Client, folderName string) (*GDriveStorage, error) {
	return NewGDriveStorageForDestination(ctx, storer, accClient, store.CloudDestination{
		ID:         store.LegacyDestinationID("gdrive"),
		Provider:   "gdrive",
		UseAccount: true,
	}, folderName)
}

// NewGDriveStorageForDestination creates a new GDriveStorage for a specific destination configuration.
func NewGDriveStorageForDestination(ctx context.Context, storer store.LocalStorer, accClient *account.Client, dest store.CloudDestination, folderName string) (*GDriveStorage, error) {
	client, err := GetGDriveClientForDestination(ctx, storer, accClient, dest)
	if err != nil {
		return nil, err
	}

	srv, err := drive.NewService(ctx, option.WithHTTPClient(client))
	if err != nil {
		return nil, fmt.Errorf("failed to create drive service: %w", err)
	}

	// Find or create backup folder
	var folderID string
	
	if folderName == "" {
		folderID = "root"
	} else {
		parts := strings.Split(folderName, "/")
		for _, part := range parts {
		if part == "" {
			continue
		}

		q := fmt.Sprintf("name='%s' and mimeType='application/vnd.google-apps.folder' and trashed=false", part)
		if folderID != "" {
			q += fmt.Sprintf(" and '%s' in parents", folderID)
		}
		
		fileList, err := srv.Files.List().Q(q).Spaces("drive").Fields("files(id, name)").Do()
		if err != nil {
			return nil, fmt.Errorf("failed to search for backup folder: %w", err)
		}

		if len(fileList.Files) == 0 {
			// Create folder
			folder := &drive.File{
				Name:     part,
				MimeType: "application/vnd.google-apps.folder",
			}
			if folderID != "" {
				folder.Parents = []string{folderID}
			}
			f, err := srv.Files.Create(folder).Fields("id").Do()
			if err != nil {
				return nil, fmt.Errorf("failed to create backup folder: %w", err)
			}
			folderID = f.Id
		} else {
			folderID = fileList.Files[0].Id
		}
		}
	}

	return &GDriveStorage{
		srv:      srv,
		folderID: folderID,
	}, nil
}

// List returns metadata for all backups in Google Drive.
func (s *GDriveStorage) List() ([]BackupMeta, error) {
	q := fmt.Sprintf("'%s' in parents and trashed=false", s.folderID)
	// Fetch id, name, size, and createdTime
	fileList, err := srvList(s.srv, q)
	if err != nil {
		return nil, err
	}

	var backups []BackupMeta
	for _, f := range fileList {
		if f.MimeType == "application/vnd.google-apps.folder" {
			continue
		}
		
		t, _ := time.Parse(time.RFC3339, f.CreatedTime)
		backups = append(backups, BackupMeta{
			Filename:  f.Name,
			Size:      f.Size,
			CreatedAt: t,
		})
	}
	return backups, nil
}

func srvList(srv *drive.Service, q string) ([]*drive.File, error) {
	var files []*drive.File
	pageToken := ""
	for {
		req := srv.Files.List().Q(q).Spaces("drive").Fields("nextPageToken, files(id, name, size, createdTime, mimeType)")
		if pageToken != "" {
			req = req.PageToken(pageToken)
		}
		res, err := req.Do()
		if err != nil {
			return nil, fmt.Errorf("failed to list drive files: %w", err)
		}
		files = append(files, res.Files...)
		pageToken = res.NextPageToken
		if pageToken == "" {
			break
		}
	}
	return files, nil
}

func (s *GDriveStorage) getFileIDByName(name string) (string, error) {
	q := fmt.Sprintf("name='%s' and '%s' in parents and trashed=false", name, s.folderID)
	fileList, err := srvList(s.srv, q)
	if err != nil {
		return "", err
	}
	if len(fileList) == 0 {
		return "", fmt.Errorf("file not found: %s", name)
	}
	return fileList[0].Id, nil
}

// Write streams data to a backup file in Google Drive, updating an existing file of the same name in place.
func (s *GDriveStorage) Write(name string, data io.Reader) error {
	if existingID, err := s.getFileIDByName(name); err == nil && existingID != "" {
		_, updateErr := s.srv.Files.Update(existingID, &drive.File{}).Media(data).Do()
		if updateErr != nil {
			return fmt.Errorf("failed to update file in Google Drive: %w", updateErr)
		}
		return nil
	}

	file := &drive.File{
		Name:    name,
		Parents: []string{s.folderID},
	}
	_, err := s.srv.Files.Create(file).Media(data).Do()
	if err != nil {
		return fmt.Errorf("failed to upload backup to Google Drive: %w", err)
	}
	return nil
}

// Read opens a backup file from Google Drive for reading.
func (s *GDriveStorage) Read(filename string) (io.ReadCloser, error) {
	fileID, err := s.getFileIDByName(filename)
	if err != nil {
		return nil, err
	}

	res, err := s.srv.Files.Get(fileID).Download()
	if err != nil {
		return nil, fmt.Errorf("failed to download backup from Google Drive: %w", err)
	}

	return res.Body, nil
}

// Delete removes a backup file from Google Drive.
func (s *GDriveStorage) Delete(filename string) error {
	fileID, err := s.getFileIDByName(filename)
	if err != nil {
		return err
	}

	err = s.srv.Files.Delete(fileID).Do()
	if err != nil {
		return fmt.Errorf("failed to delete backup from Google Drive: %w", err)
	}
	return nil
}

// GetPath returns empty string for Google Drive.
func (s *GDriveStorage) GetPath(filename string) string {
	return ""
}

// GetStorageLocation returns the Google Drive folder URL.
func (s *GDriveStorage) GetStorageLocation() (string, string) {
	return fmt.Sprintf("https://drive.google.com/drive/folders/%s", s.folderID), "url"
}
