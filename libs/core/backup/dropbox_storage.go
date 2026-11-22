package backup

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"path"
	"strings"
	"time"

	"github.com/dropbox/dropbox-sdk-go-unofficial/v6/dropbox"
	"github.com/dropbox/dropbox-sdk-go-unofficial/v6/dropbox/files"
	"gitlab.com/bherville/mundus/libs/core/store"
)

const (
	dropboxSimpleUploadLimit = 100 * 1024 * 1024 // 100 MiB (well under Dropbox 150 MiB limit)
	dropboxChunkSize         = 32 * 1024 * 1024  // 32 MiB chunked upload session
)

// DropboxStorage implements Storage for Dropbox using dropbox-sdk-go-unofficial.
type DropboxStorage struct {
	client files.Client
	prefix string // Normalized with leading "/" e.g. "/MundusBackups/Live", or "" for root
}

// NewDropboxStorage creates a new DropboxStorage backed by a privacy-guarded OAuth2 HTTP client.
func NewDropboxStorage(ctx context.Context, storer store.LocalStorer, dest store.CloudDestination, prefix string) (*DropboxStorage, error) {
	httpClient, err := GetDropboxClientForDestination(ctx, storer, dest)
	if err != nil {
		return nil, err
	}
	return NewDropboxStorageWithConfig(dropbox.Config{
		Client: httpClient,
	}, prefix), nil
}

// NewDropboxStorageWithConfig creates a DropboxStorage from an explicit dropbox.Config (useful for testing).
func NewDropboxStorageWithConfig(cfg dropbox.Config, prefix string) *DropboxStorage {
	clean := strings.Trim(strings.ReplaceAll(prefix, "\\", "/"), "/")
	if clean != "" {
		clean = "/" + clean
	}
	return &DropboxStorage{
		client: files.New(cfg),
		prefix: clean,
	}
}

func (s *DropboxStorage) filePath(name string) string {
	cleaned := strings.Trim(name, "/")
	if s.prefix == "" {
		return "/" + cleaned
	}
	return path.Join(s.prefix, cleaned)
}

func isDropboxPathNotFound(err error) bool {
	if err == nil {
		return false
	}
	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "not_found") || strings.Contains(msg, "path/not_found")
}

// List returns metadata for all backup files in the Dropbox prefix folder.
func (s *DropboxStorage) List() ([]BackupMeta, error) {
	arg := files.NewListFolderArg(s.prefix)
	res, err := s.client.ListFolder(arg)
	if err != nil {
		if isDropboxPathNotFound(err) {
			return nil, nil
		}
		return nil, fmt.Errorf("failed to list Dropbox files: %w", err)
	}

	var backups []BackupMeta
	appendEntries := func(entries []files.IsMetadata) {
		for _, entry := range entries {
			if fm, ok := entry.(*files.FileMetadata); ok {
				backups = append(backups, BackupMeta{
					Filename:  fm.Name,
					Size:      int64(fm.Size),
					CreatedAt: time.Time(fm.ServerModified),
				})
			}
		}
	}

	appendEntries(res.Entries)
	for res.HasMore {
		res, err = s.client.ListFolderContinue(files.NewListFolderContinueArg(res.Cursor))
		if err != nil {
			return nil, fmt.Errorf("failed to continue Dropbox listing: %w", err)
		}
		appendEntries(res.Entries)
	}
	return backups, nil
}

// Write uploads a backup file to Dropbox, using chunked upload sessions for large archives.
func (s *DropboxStorage) Write(name string, data io.Reader) error {
	payload, err := io.ReadAll(data)
	if err != nil {
		return fmt.Errorf("failed to buffer Dropbox payload: %w", err)
	}
	targetPath := s.filePath(name)

	if len(payload) <= dropboxSimpleUploadLimit {
		arg := files.NewUploadArg(targetPath)
		arg.Mode = &files.WriteMode{Tagged: dropbox.Tagged{Tag: files.WriteModeOverwrite}}
		if _, err := s.client.Upload(arg, bytes.NewReader(payload)); err != nil {
			return fmt.Errorf("failed to upload backup to Dropbox: %w", err)
		}
		return nil
	}

	// Chunked upload session for > 100 MiB
	total := len(payload)
	firstEnd := dropboxChunkSize
	if firstEnd > total {
		firstEnd = total
	}
	startRes, err := s.client.UploadSessionStart(files.NewUploadSessionStartArg(), bytes.NewReader(payload[:firstEnd]))
	if err != nil {
		return fmt.Errorf("failed to start Dropbox upload session: %w", err)
	}

	offset := firstEnd
	for offset < total {
		end := offset + dropboxChunkSize
		if end > total {
			end = total
		}
		cursor := files.NewUploadSessionCursor(startRes.SessionId, uint64(offset))
		appendArg := files.NewUploadSessionAppendArg(cursor)
		if err := s.client.UploadSessionAppendV2(appendArg, bytes.NewReader(payload[offset:end])); err != nil {
			return fmt.Errorf("failed to append Dropbox upload chunk: %w", err)
		}
		offset = end
	}

	commit := files.NewCommitInfo(targetPath)
	commit.Mode = &files.WriteMode{Tagged: dropbox.Tagged{Tag: files.WriteModeOverwrite}}
	finishArg := files.NewUploadSessionFinishArg(files.NewUploadSessionCursor(startRes.SessionId, uint64(total)), commit)
	if _, err := s.client.UploadSessionFinish(finishArg, nil); err != nil {
		return fmt.Errorf("failed to finish Dropbox upload session: %w", err)
	}
	return nil
}

// Read downloads a backup file from Dropbox.
func (s *DropboxStorage) Read(filename string) (io.ReadCloser, error) {
	_, content, err := s.client.Download(files.NewDownloadArg(s.filePath(filename)))
	if err != nil {
		return nil, fmt.Errorf("failed to download backup from Dropbox: %w", err)
	}
	return content, nil
}

// Delete removes a backup file from Dropbox.
func (s *DropboxStorage) Delete(filename string) error {
	if _, err := s.client.DeleteV2(files.NewDeleteArg(s.filePath(filename))); err != nil {
		if isDropboxPathNotFound(err) {
			return nil
		}
		return fmt.Errorf("failed to delete backup from Dropbox: %w", err)
	}
	return nil
}

// GetPath returns empty string for Dropbox.
func (s *DropboxStorage) GetPath(_ string) string {
	return ""
}

// GetStorageLocation returns the Dropbox web folder URL.
func (s *DropboxStorage) GetStorageLocation() (string, string) {
	if s.prefix == "" {
		return "https://www.dropbox.com/home", "url"
	}
	return "https://www.dropbox.com/home" + s.prefix, "url"
}
