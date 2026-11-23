package backup

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"path"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/store"
)

const (
	defaultGraphBaseURL       = "https://graph.microsoft.com/v1.0"
	oneDriveSimpleUploadLimit = 4 * 1024 * 1024  // 4 MiB Graph simple upload limit
	oneDriveChunkSize         = 10 * 320 * 1024  // 3.2 MiB (multiple of 320 KiB as required by Graph)
)

// OneDriveStorage implements Storage for Microsoft OneDrive via Microsoft Graph v1.0.
type OneDriveStorage struct {
	httpClient   *http.Client
	noAuthClient *http.Client
	baseURL      string
	prefix       string
	webURL       string
}

// NewOneDriveStorage creates a new OneDriveStorage using the provided Mundus Account client or local OAuth token.
func NewOneDriveStorage(ctx context.Context, storer store.LocalStorer, accClient *account.Client, dest store.CloudDestination, prefix string) (*OneDriveStorage, error) {
	httpClient, err := GetOneDriveClientForDestination(ctx, storer, accClient, dest)
	if err != nil {
		return nil, err
	}
	noAuthClient := newGuardedCloudHTTPClient(ctx, storer)
	return NewOneDriveStorageWithClients(ctx, httpClient, noAuthClient, defaultGraphBaseURL, prefix)
}

// NewOneDriveStorageWithClients constructs a OneDriveStorage with explicit HTTP clients and Graph base URL (useful for testing).
func NewOneDriveStorageWithClients(ctx context.Context, httpClient, noAuthClient *http.Client, baseURL, prefix string) (*OneDriveStorage, error) {
	if httpClient == nil {
		return nil, fmt.Errorf("OneDrive HTTP client is required")
	}
	if noAuthClient == nil {
		noAuthClient = httpClient
	}
	if baseURL == "" {
		baseURL = defaultGraphBaseURL
	}
	cleanPrefix := strings.Trim(strings.ReplaceAll(prefix, "\\", "/"), "/")

	s := &OneDriveStorage{
		httpClient:   httpClient,
		noAuthClient: noAuthClient,
		baseURL:      strings.TrimRight(baseURL, "/"),
		prefix:       cleanPrefix,
		webURL:       "https://onedrive.live.com",
	}

	if err := s.ensureFolder(ctx); err != nil {
		return nil, err
	}
	return s, nil
}

func encodeGraphPath(relPath string) string {
	parts := strings.Split(strings.Trim(relPath, "/"), "/")
	encoded := make([]string, 0, len(parts))
	for _, p := range parts {
		if p != "" {
			encoded = append(encoded, url.PathEscape(p))
		}
	}
	return strings.Join(encoded, "/")
}

func (s *OneDriveStorage) itemEndpoint(relPath string, suffix string) string {
	cleaned := strings.Trim(relPath, "/")
	if cleaned == "" {
		if suffix == "" {
			return s.baseURL + "/me/drive/root"
		}
		return s.baseURL + "/me/drive/root" + suffix
	}
	return fmt.Sprintf("%s/me/drive/root:/%s:%s", s.baseURL, encodeGraphPath(cleaned), suffix)
}

func (s *OneDriveStorage) fullRelPath(filename string) string {
	if s.prefix == "" {
		return strings.Trim(filename, "/")
	}
	return path.Join(s.prefix, strings.Trim(filename, "/"))
}

func (s *OneDriveStorage) ensureFolder(ctx context.Context) error {
	if s.prefix == "" {
		return nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, s.itemEndpoint(s.prefix, ""), nil)
	if err != nil {
		return err
	}
	resp, err := s.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("failed to check OneDrive folder: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusOK {
		var meta struct {
			WebURL string `json:"webUrl"`
		}
		if json.NewDecoder(resp.Body).Decode(&meta) == nil && meta.WebURL != "" {
			s.webURL = meta.WebURL
		}
		return nil
	}
	if resp.StatusCode != http.StatusNotFound {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return fmt.Errorf("failed to inspect OneDrive folder (%d): %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	// Create missing path segments sequentially
	segments := strings.Split(s.prefix, "/")
	curPath := ""
	for _, seg := range segments {
		if seg == "" {
			continue
		}
		parentChildrenURL := s.itemEndpoint(curPath, "/children")
		payload, _ := json.Marshal(map[string]interface{}{
			"name":                              seg,
			"folder":                            map[string]interface{}{},
			"@microsoft.graph.conflictBehavior": "replace",
		})
		createReq, err := http.NewRequestWithContext(ctx, http.MethodPost, parentChildrenURL, bytes.NewReader(payload))
		if err != nil {
			return err
		}
		createReq.Header.Set("Content-Type", "application/json")
		createResp, err := s.httpClient.Do(createReq)
		if err != nil {
			return fmt.Errorf("failed to create OneDrive folder %q: %w", seg, err)
		}
		var created struct {
			WebURL string `json:"webUrl"`
		}
		if createResp.StatusCode >= 200 && createResp.StatusCode < 300 {
			_ = json.NewDecoder(createResp.Body).Decode(&created)
			_ = createResp.Body.Close()
			if created.WebURL != "" {
				s.webURL = created.WebURL
			}
		} else if createResp.StatusCode == http.StatusConflict {
			_ = createResp.Body.Close()
		} else {
			body, _ := io.ReadAll(io.LimitReader(createResp.Body, 4096))
			_ = createResp.Body.Close()
			return fmt.Errorf("failed to create OneDrive folder %q (%d): %s", seg, createResp.StatusCode, strings.TrimSpace(string(body)))
		}
		if curPath == "" {
			curPath = seg
		} else {
			curPath = curPath + "/" + seg
		}
	}
	return nil
}

type graphDriveItem struct {
	ID                   string    `json:"id"`
	Name                 string    `json:"name"`
	Size                 int64     `json:"size"`
	LastModifiedDateTime string    `json:"lastModifiedDateTime"`
	CreatedDateTime      string    `json:"createdDateTime"`
	Folder               *struct{} `json:"folder,omitempty"`
}

// List returns metadata for all backups in the OneDrive prefix folder.
func (s *OneDriveStorage) List() ([]BackupMeta, error) {
	ctx := context.Background()
	nextURL := s.itemEndpoint(s.prefix, "/children") + "?$select=id,name,size,lastModifiedDateTime,createdDateTime,folder"

	var backups []BackupMeta
	for nextURL != "" {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, nextURL, nil)
		if err != nil {
			return nil, err
		}
		resp, err := s.httpClient.Do(req)
		if err != nil {
			return nil, fmt.Errorf("failed to list OneDrive files: %w", err)
		}
		if resp.StatusCode == http.StatusNotFound {
			_ = resp.Body.Close()
			return backups, nil
		}
		if resp.StatusCode >= 400 {
			body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
			_ = resp.Body.Close()
			return nil, fmt.Errorf("failed to list OneDrive files (%d): %s", resp.StatusCode, strings.TrimSpace(string(body)))
		}

		var page struct {
			Value    []graphDriveItem `json:"value"`
			NextLink string           `json:"@odata.nextLink"`
		}
		decErr := json.NewDecoder(resp.Body).Decode(&page)
		_ = resp.Body.Close()
		if decErr != nil {
			return nil, fmt.Errorf("failed to decode OneDrive listing: %w", decErr)
		}

		for _, item := range page.Value {
			if item.Folder != nil || item.Name == "" {
				continue
			}
			tsStr := item.LastModifiedDateTime
			if tsStr == "" {
				tsStr = item.CreatedDateTime
			}
			t, _ := time.Parse(time.RFC3339, tsStr)
			backups = append(backups, BackupMeta{
				Filename:  item.Name,
				Size:      item.Size,
				CreatedAt: t,
			})
		}
		nextURL = page.NextLink
	}
	return backups, nil
}

// Write uploads a backup file to OneDrive, using an upload session for payloads > 4 MiB.
func (s *OneDriveStorage) Write(name string, data io.Reader) error {
	payload, err := io.ReadAll(data)
	if err != nil {
		return fmt.Errorf("failed to buffer OneDrive payload: %w", err)
	}
	ctx := context.Background()
	relPath := s.fullRelPath(name)

	if len(payload) <= oneDriveSimpleUploadLimit {
		uploadURL := s.itemEndpoint(relPath, "/content")
		req, err := http.NewRequestWithContext(ctx, http.MethodPut, uploadURL, bytes.NewReader(payload))
		if err != nil {
			return err
		}
		req.Header.Set("Content-Type", "application/octet-stream")
		resp, err := s.httpClient.Do(req)
		if err != nil {
			return fmt.Errorf("failed to upload file to OneDrive: %w", err)
		}
		defer resp.Body.Close()
		if resp.StatusCode >= 400 {
			body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
			return fmt.Errorf("failed to upload file to OneDrive (%d): %s", resp.StatusCode, strings.TrimSpace(string(body)))
		}
		return nil
	}

	// Resumable upload session for > 4 MiB
	sessionURL := s.itemEndpoint(relPath, "/createUploadSession")
	sessionBody, _ := json.Marshal(map[string]interface{}{
		"item": map[string]string{
			"@microsoft.graph.conflictBehavior": "replace",
			"name":                              path.Base(relPath),
		},
	})
	sessReq, err := http.NewRequestWithContext(ctx, http.MethodPost, sessionURL, bytes.NewReader(sessionBody))
	if err != nil {
		return err
	}
	sessReq.Header.Set("Content-Type", "application/json")
	sessResp, err := s.httpClient.Do(sessReq)
	if err != nil {
		return fmt.Errorf("failed to create OneDrive upload session: %w", err)
	}
	if sessResp.StatusCode >= 400 {
		body, _ := io.ReadAll(io.LimitReader(sessResp.Body, 4096))
		_ = sessResp.Body.Close()
		return fmt.Errorf("failed to create OneDrive upload session (%d): %s", sessResp.StatusCode, strings.TrimSpace(string(body)))
	}
	var sessionRes struct {
		UploadURL string `json:"uploadUrl"`
	}
	decErr := json.NewDecoder(sessResp.Body).Decode(&sessionRes)
	_ = sessResp.Body.Close()
	if decErr != nil || sessionRes.UploadURL == "" {
		return fmt.Errorf("invalid OneDrive upload session response")
	}

	total := len(payload)
	for offset := 0; offset < total; offset += oneDriveChunkSize {
		end := offset + oneDriveChunkSize
		if end > total {
			end = total
		}
		chunk := payload[offset:end]
		chunkReq, err := http.NewRequestWithContext(ctx, http.MethodPut, sessionRes.UploadURL, bytes.NewReader(chunk))
		if err != nil {
			return err
		}
		chunkReq.Header.Set("Content-Range", fmt.Sprintf("bytes %d-%d/%d", offset, end-1, total))
		chunkReq.Header.Set("Content-Type", "application/octet-stream")
		chunkResp, err := s.noAuthClient.Do(chunkReq)
		if err != nil {
			return fmt.Errorf("failed uploading OneDrive chunk: %w", err)
		}
		body, _ := io.ReadAll(io.LimitReader(chunkResp.Body, 4096))
		_ = chunkResp.Body.Close()
		if chunkResp.StatusCode >= 400 {
			return fmt.Errorf("OneDrive chunk upload failed (%d): %s", chunkResp.StatusCode, strings.TrimSpace(string(body)))
		}
	}
	return nil
}

// Read downloads a backup file from OneDrive.
func (s *OneDriveStorage) Read(filename string) (io.ReadCloser, error) {
	ctx := context.Background()
	downloadURL := s.itemEndpoint(s.fullRelPath(filename), "/content")
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, downloadURL, nil)
	if err != nil {
		return nil, err
	}
	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to download file from OneDrive: %w", err)
	}
	if resp.StatusCode >= 400 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		_ = resp.Body.Close()
		return nil, fmt.Errorf("failed to download file from OneDrive (%d): %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return resp.Body, nil
}

// Delete removes a backup file from OneDrive.
func (s *OneDriveStorage) Delete(filename string) error {
	ctx := context.Background()
	deleteURL := s.itemEndpoint(s.fullRelPath(filename), "")
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete, deleteURL, nil)
	if err != nil {
		return err
	}
	resp, err := s.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("failed to delete file from OneDrive: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil
	}
	if resp.StatusCode >= 400 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return fmt.Errorf("failed to delete file from OneDrive (%d): %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return nil
}

// GetPath returns empty string for OneDrive.
func (s *OneDriveStorage) GetPath(_ string) string {
	return ""
}

// GetStorageLocation returns the OneDrive folder web URL.
func (s *OneDriveStorage) GetStorageLocation() (string, string) {
	return s.webURL, "url"
}
