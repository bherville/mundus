package backup

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
	"golang.org/x/oauth2"
)

type mockStorerForBackup struct {
	config    store.Config
	context   string
	err       error
	installed []domain.Addon
}

func (m *mockStorerForBackup) GetConfig() (store.Config, error) {
	return m.config, m.err
}

func (m *mockStorerForBackup) SaveConfig(config store.Config) error {
	m.config = config
	return nil
}

func (m *mockStorerForBackup) GetActiveContext() string {
	return m.context
}

func (m *mockStorerForBackup) SetActiveContext(name string) error {
	return nil
}

func (m *mockStorerForBackup) ListInstalled() ([]domain.Addon, error) {
	return m.installed, nil
}

func (m *mockStorerForBackup) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	return nil
}

func (m *mockStorerForBackup) Remove(id string) error {
	return nil
}

func (m *mockStorerForBackup) UpdateAddonMetadata(addon domain.Addon) error {
	return nil
}

func TestManager_GetBackupPath(t *testing.T) {
	mock := &mockStorerForBackup{
		config: store.Config{
			BackupPath: "/tmp/backups",
		},
		context: "Live",
	}

	m := NewManager(mock)

	path, err := m.GetBackupPath()
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	expected := filepath.Join("/tmp/backups", "Live")
	if path != expected {
		t.Errorf("Expected path %s, got %s", expected, path)
	}
}

func TestManager_GetBackupPath_CloudProvider(t *testing.T) {
	mock := &mockStorerForBackup{
		config: store.Config{
			CloudDestinations: []store.CloudDestination{
				{ID: "gd-1", Provider: "gdrive", Enabled: true, SyncEnabled: true},
			},
		},
		context: "Live",
	}

	m := NewManager(mock)

	_, err := m.GetBackupPath()
	if err == nil {
		t.Fatalf("Expected error for cloud provider, got nil")
	}
}

func TestLocalStorage_FullLifecycle(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "backup_local_storage")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	ls, err := NewLocalStorage(tmpDir)
	if err != nil {
		t.Fatalf("NewLocalStorage failed: %v", err)
	}

	loc, typ := ls.GetStorageLocation()
	if loc != tmpDir || typ != "local" {
		t.Errorf("Expected GetStorageLocation (%q, \"local\"), got (%q, %q)", tmpDir, loc, typ)
	}

	// 1. Write backup
	content := "backup data content"
	err = ls.Write("test_backup.zip", strings.NewReader(content))
	if err != nil {
		t.Fatalf("Write failed: %v", err)
	}

	// 2. GetPath
	expectedPath := filepath.Join(tmpDir, "test_backup.zip")
	if ls.GetPath("test_backup.zip") != expectedPath {
		t.Errorf("Expected path %q, got %q", expectedPath, ls.GetPath("test_backup.zip"))
	}

	// 3. List
	list, err := ls.List()
	if err != nil {
		t.Fatalf("List failed: %v", err)
	}
	if len(list) != 1 || list[0].Filename != "test_backup.zip" {
		t.Errorf("Expected list with 'test_backup.zip', got %v", list)
	}

	// 4. Read
	rc, err := ls.Read("test_backup.zip")
	if err != nil {
		t.Fatalf("Read failed: %v", err)
	}
	data, err := io.ReadAll(rc)
	rc.Close()
	if err != nil {
		t.Fatal(err)
	}
	if string(data) != content {
		t.Errorf("Expected content %q, got %q", content, string(data))
	}

	// 5. Delete
	err = ls.Delete("test_backup.zip")
	if err != nil {
		t.Fatalf("Delete failed: %v", err)
	}

	// Verify deleted
	list2, _ := ls.List()
	if len(list2) != 0 {
		t.Errorf("Expected empty list, got %v", list2)
	}
}

func TestBackupManager_FullFlow(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "backup_manager_flow")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	svDir := filepath.Join(tmpDir, "SavedVariables")
	os.MkdirAll(svDir, 0755)

	// Create dummy SavedVariables file
	os.WriteFile(filepath.Join(svDir, "Addon1.lua"), []byte("addon data"), 0644)

	backupDir := filepath.Join(tmpDir, "backups")

	st := &mockStorerForBackup{
		config: store.Config{
			BackupPath: backupDir,
			Contexts: map[string]store.Context{
				"Live": {
					Name:               "Live",
					AddonPath:          addonDir,
					SavedVariablesPath: svDir,
				},
			},
		},
		context: "Live",
	}

	mgr := NewManager(st)

	// 1. Create Backup
	err = mgr.CreateBackup("vars_backup.zip")
	if err != nil {
		t.Fatalf("CreateBackup failed: %v", err)
	}

	// Verify backup file exists
	loc, _, _ := mgr.GetStorageLocation()
	expectedFile := filepath.Join(loc, "vars_backup.zip")
	if _, err := os.Stat(expectedFile); os.IsNotExist(err) {
		t.Fatalf("Backup file not created at %q", expectedFile)
	}

	// 2. List Backups
	list, err := mgr.ListBackups()
	if err != nil {
		t.Fatalf("ListBackups failed: %v", err)
	}
	if len(list) != 1 || list[0].Filename != "vars_backup.zip" {
		t.Errorf("Expected vars_backup.zip in list, got %v", list)
	}

	// Delete local SavedVariables file to test restore
	os.Remove(filepath.Join(svDir, "Addon1.lua"))

	// 3. Restore Backup
	err = mgr.RestoreBackup("vars_backup.zip")
	if err != nil {
		t.Fatalf("RestoreBackup failed: %v", err)
	}

	// Verify restored file
	restoredBytes, err := os.ReadFile(filepath.Join(svDir, "Addon1.lua"))
	if err != nil {
		t.Fatalf("Failed to read restored file: %v", err)
	}
	if string(restoredBytes) != "addon data" {
		t.Errorf("Expected restored content 'addon data', got %q", string(restoredBytes))
	}

	// 4. Delete Backup
	err = mgr.DeleteBackup("vars_backup.zip")
	if err != nil {
		t.Fatalf("DeleteBackup failed: %v", err)
	}

	// Verify deleted
	if _, err := os.Stat(expectedFile); !os.IsNotExist(err) {
		t.Error("Expected backup file to be deleted")
	}
}

type redirectTransport struct {
	targetHost string
}

func (t *redirectTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	req.URL.Scheme = "http"
	req.URL.Host = t.targetHost
	return http.DefaultTransport.RoundTrip(req)
}

func TestS3Storage_AllMethods(t *testing.T) {
	// Spin up mock S3 server
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/xml")

		// 1. List request
		if r.Method == http.MethodGet && r.URL.Query().Get("list-type") == "2" {
			xmlList := `<?xml version="1.0" encoding="UTF-8"?>
<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
    <Name>my-bucket</Name>
    <Prefix>Live/</Prefix>
    <KeyCount>1</KeyCount>
    <Contents>
        <Key>Live/vars_backup.zip</Key>
        <LastModified>2023-10-10T00:00:00.000Z</LastModified>
        <Size>1024</Size>
    </Contents>
</ListBucketResult>`
			w.Write([]byte(xmlList))
			return
		}

		// 2. Read request
		if r.Method == http.MethodGet && r.URL.Path == "/my-bucket/Live/vars_backup.zip" {
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Write([]byte("mock-s3-bytes"))
			return
		}

		// 3. Write request
		if r.Method == http.MethodPut && r.URL.Path == "/my-bucket/Live/vars_backup.zip" {
			w.WriteHeader(http.StatusOK)
			return
		}

		// 4. Delete request
		if r.Method == http.MethodDelete && r.URL.Path == "/my-bucket/Live/vars_backup.zip" {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		w.WriteHeader(http.StatusNotFound)
	}))
	defer server.Close()

	cfg := store.S3Config{
		Bucket:    "my-bucket",
		Region:    "us-west-2",
		AccessKey: "key",
		SecretKey: "secret",
		Endpoint:  server.URL,
	}

	s3Storage, err := NewS3Storage(context.Background(), cfg, "Live")
	if err != nil {
		t.Fatal(err)
	}

	// GetStorageLocation
	loc, typ := s3Storage.GetStorageLocation()
	expectedLoc := "https://s3.console.aws.amazon.com/s3/buckets/my-bucket?prefix=Live/"
	if loc != expectedLoc || typ != "url" {
		t.Errorf("Expected GetStorageLocation s3 details, got %q, %q", loc, typ)
	}

	// GetPath
	if s3Storage.GetPath("test.zip") != "" {
		t.Errorf("Expected empty path, got %q", s3Storage.GetPath("test.zip"))
	}

	// List
	list, err := s3Storage.List()
	if err != nil {
		t.Fatalf("List failed: %v", err)
	}
	if len(list) != 1 || list[0].Filename != "vars_backup.zip" {
		t.Errorf("Expected vars_backup.zip, got %v", list)
	}

	// Write
	err = s3Storage.Write("vars_backup.zip", strings.NewReader("data"))
	if err != nil {
		t.Fatalf("Write failed: %v", err)
	}

	// Read
	rc, err := s3Storage.Read("vars_backup.zip")
	if err != nil {
		t.Fatalf("Read failed: %v", err)
	}
	bytes, err := io.ReadAll(rc)
	rc.Close()
	if err != nil || string(bytes) != "mock-s3-bytes" {
		t.Errorf("Expected 'mock-s3-bytes', got %q, err: %v", string(bytes), err)
	}

	// Delete
	err = s3Storage.Delete("vars_backup.zip")
	if err != nil {
		t.Fatalf("Delete failed: %v", err)
	}
}

func TestGDriveStorage_AllMethods(t *testing.T) {
	// GDrive mock server
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")

		// 1. Find folder list request
		if r.Method == http.MethodGet && strings.Contains(r.URL.Query().Get("q"), "mimeType='application/vnd.google-apps.folder'") {
			resp := `{
				"files": [
					{"id": "folder-123", "name": "MundusBackups"}
				]
			}`
			w.Write([]byte(resp))
			return
		}

		// 2. List backups request
		if r.Method == http.MethodGet && strings.Contains(r.URL.Query().Get("q"), "'folder-123' in parents") {
			resp := `{
				"files": [
					{"id": "file-123", "name": "vars_backup.zip", "size": "2048", "createdTime": "2023-10-10T00:00:00Z"}
				]
			}`
			w.Write([]byte(resp))
			return
		}

		// 3. Write backup request (Create or in-place Update)
		if (r.Method == http.MethodPost && r.URL.Path == "/upload/drive/v3/files") ||
			(r.Method == http.MethodPatch && r.URL.Path == "/upload/drive/v3/files/file-123") {
			resp := `{"id": "file-123", "name": "vars_backup.zip"}`
			w.Write([]byte(resp))
			return
		}

		// 4. Delete request
		if r.Method == http.MethodDelete && r.URL.Path == "/drive/v3/files/file-123" {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		// 5. Read request (metadata)
		if r.Method == http.MethodGet && r.URL.Path == "/drive/v3/files/file-123" && r.URL.Query().Get("alt") != "media" {
			resp := `{"id": "file-123", "name": "vars_backup.zip"}`
			w.Write([]byte(resp))
			return
		}

		// 6. Read request (media content)
		if r.Method == http.MethodGet && r.URL.Path == "/drive/v3/files/file-123" && r.URL.Query().Get("alt") == "media" {
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Write([]byte("mock-gdrive-bytes"))
			return
		}

		w.WriteHeader(http.StatusNotFound)
	}))
	defer server.Close()

	// Intercept transport for oauth2 Client
	redirectCli := &http.Client{
		Transport: &redirectTransport{targetHost: strings.TrimPrefix(server.URL, "http://")},
	}
	ctx := context.WithValue(context.Background(), oauth2.HTTPClient, redirectCli)

	dest := store.CloudDestination{
		ID:         "gd-1",
		Provider:   "gdrive",
		Enabled:    true,
		OAuthToken: `{"access_token":"dummy","token_type":"Bearer","refresh_token":"dummy","expiry":"2099-01-01T00:00:00Z"}`,
	}
	st := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled: true,
			CloudDestinations:   []store.CloudDestination{dest},
		},
	}

	gdriveStorage, err := NewGDriveStorage(ctx, st, nil, dest, "MundusBackups")
	if err != nil {
		t.Fatalf("NewGDriveStorage failed: %v", err)
	}

	// GetStorageLocation
	loc, typ := gdriveStorage.GetStorageLocation()
	expectedLoc := "https://drive.google.com/drive/folders/folder-123"
	if loc != expectedLoc || typ != "url" {
		t.Errorf("Expected GDrive details, got %q, %q", loc, typ)
	}

	// GetPath
	if gdriveStorage.GetPath("vars_backup.zip") != "" {
		t.Errorf("Expected empty path, got %q", gdriveStorage.GetPath("vars_backup.zip"))
	}

	// List
	list, err := gdriveStorage.List()
	if err != nil {
		t.Fatalf("List failed: %v", err)
	}
	if len(list) != 1 || list[0].Filename != "vars_backup.zip" {
		t.Errorf("Expected vars_backup.zip, got %v", list)
	}

	// Write
	err = gdriveStorage.Write("vars_backup.zip", strings.NewReader("data"))
	if err != nil {
		t.Fatalf("Write failed: %v", err)
	}

	// Read
	rc, err := gdriveStorage.Read("vars_backup.zip")
	if err != nil {
		t.Fatalf("Read failed: %v", err)
	}
	bytes, err := io.ReadAll(rc)
	rc.Close()
	if err != nil || string(bytes) != "mock-gdrive-bytes" {
		t.Errorf("Expected 'mock-gdrive-bytes', got %q, err: %v", string(bytes), err)
	}

	// Delete
	err = gdriveStorage.Delete("vars_backup.zip")
	if err != nil {
		t.Fatalf("Delete failed: %v", err)
	}
}

func TestGetGDriveClient_InvalidToken(t *testing.T) {
	st := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled: true,
		},
	}
	_, err := GetGDriveClientForDestination(context.Background(), st, nil, store.CloudDestination{
		ID:         "gd-1",
		Provider:   "gdrive",
		OAuthToken: "invalid-json",
	})
	if err == nil {
		t.Error("Expected error for invalid OAuthToken JSON")
	}

	_, err = GetGDriveClientForDestination(context.Background(), st, nil, store.CloudDestination{
		ID:       "gd-2",
		Provider: "gdrive",
	})
	if err == nil {
		t.Error("Expected error for empty OAuthToken")
	}
}

func TestGDriveStorage_API_Errors(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer server.Close()

	redirectCli := &http.Client{
		Transport: &redirectTransport{targetHost: strings.TrimPrefix(server.URL, "http://")},
	}
	ctx := context.WithValue(context.Background(), oauth2.HTTPClient, redirectCli)

	dest := store.CloudDestination{
		ID:         "gd-1",
		Provider:   "gdrive",
		Enabled:    true,
		OAuthToken: `{"access_token":"dummy","token_type":"Bearer","refresh_token":"dummy","expiry":"2099-01-01T00:00:00Z"}`,
	}
	st := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled: true,
			CloudDestinations:   []store.CloudDestination{dest},
		},
	}

	// 1. NewGDriveStorage fails because folder search returns 500
	_, err := NewGDriveStorage(ctx, st, nil, dest, "MundusBackups")
	if err == nil {
		t.Error("Expected error when API returns 500")
	}
}

func TestS3Storage_API_Errors(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping slow S3 retry test in short mode")
	}

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer server.Close()

	cfg := store.S3Config{
		Bucket:    "my-bucket",
		Region:    "us-west-2",
		AccessKey: "key",
		SecretKey: "secret",
		Endpoint:  server.URL,
	}

	s3Storage, err := NewS3Storage(context.Background(), cfg, "Live")
	if err != nil {
		t.Fatal(err)
	}

	// 1. List fails
	_, err = s3Storage.List()
	if err == nil {
		t.Error("Expected S3 List error when server returns 500")
	}

	// 2. Write fails
	err = s3Storage.Write("vars_backup.zip", strings.NewReader("data"))
	if err == nil {
		t.Error("Expected S3 Write error when server returns 500")
	}

	// 3. Read fails
	_, err = s3Storage.Read("vars_backup.zip")
	if err == nil {
		t.Error("Expected S3 Read error when server returns 500")
	}

	// 4. Delete fails
	err = s3Storage.Delete("vars_backup.zip")
	if err == nil {
		t.Error("Expected S3 Delete error when server returns 500")
	}
}

func TestBackupManager_GetStorage_Cloud(t *testing.T) {
	// S3
	stS3 := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled: true,
			CloudDestinations: []store.CloudDestination{
				{
					ID:          "s3-1",
					Provider:    "s3",
					Enabled:     true,
					SyncEnabled: true,
					S3Config: &store.S3Config{
						Bucket: "my-bucket",
					},
				},
			},
		},
	}
	mgrS3 := NewManager(stS3)
	loc, typ, err := mgrS3.GetStorageLocation()
	if err != nil {
		t.Fatalf("GetStorageLocation failed for S3: %v", err)
	}
	if !strings.HasPrefix(loc, "https://s3.console.aws.amazon.com") || typ != "url" {
		t.Errorf("Unexpected location for S3: %s", loc)
	}

	// GDrive (triggers error in NewGDriveStorage since no network, but covers driver dispatch in getStorage)
	stGD := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled: true,
			CloudDestinations: []store.CloudDestination{
				{
					ID:          "gd-1",
					Provider:    "gdrive",
					Enabled:     true,
					SyncEnabled: true,
					OAuthToken:  `{"access_token":"dummy","token_type":"Bearer","refresh_token":"dummy","expiry":"2099-01-01T00:00:00Z"}`,
				},
			},
		},
	}
	mgrGD := NewManager(stGD)
	_, _, _ = mgrGD.GetStorageLocation()
}

func TestManager_SocialIdentityBackupAndRestore(t *testing.T) {
	tempDir := t.TempDir()
	svDir := filepath.Join(tempDir, "SavedVariables")
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatalf("failed to create SavedVariables dir: %v", err)
	}
	dummyFile := filepath.Join(svDir, "Addon.lua")
	if err := os.WriteFile(dummyFile, []byte("dummy data"), 0644); err != nil {
		t.Fatalf("failed to write dummy addon file: %v", err)
	}

	backupDir := filepath.Join(tempDir, "backups")

	mockStore := &mockStorerForBackup{
		config: store.Config{
			BackupPath: backupDir,
			Contexts: map[string]store.Context{
				"Default": {
					SavedVariablesPath: svDir,
				},
			},
			SocialUserID:                "user-backup-123",
			SocialHandle:                "tamriel_adventurer",
			SocialDisplayName:           "Tamriel Adventurer",
			SocialEmail:                 "adv@tamriel.org",
			SocialPrivacyMode:           "friends_only",
			SocialToken:                 "backup-token-abcdef123456",
			BackupIncludeSocialIdentity: true,
		},
		context: "Default",
	}

	mgr := NewManager(mockStore)

	// 1. Create backup with social identity
	backupName := "social_test_backup.zip"
	if err := mgr.CreateBackup(backupName); err != nil {
		t.Fatalf("CreateBackup failed: %v", err)
	}

	// 2. Simulate fresh install / lost identity (SocialToken and SocialHandle cleared)
	mockStore.config.SocialUserID = ""
	mockStore.config.SocialHandle = ""
	mockStore.config.SocialDisplayName = ""
	mockStore.config.SocialEmail = ""
	mockStore.config.SocialToken = ""
	mockStore.config.SocialPrivacyMode = ""

	// 3. Restore backup
	if err := mgr.RestoreBackup(backupName); err != nil {
		t.Fatalf("RestoreBackup failed: %v", err)
	}

	// 4. Assert social identity was restored into config
	cfg, err := mockStore.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed: %v", err)
	}

	if cfg.SocialHandle != "tamriel_adventurer" {
		t.Errorf("expected SocialHandle 'tamriel_adventurer', got %q", cfg.SocialHandle)
	}
	if cfg.SocialToken != "backup-token-abcdef123456" {
		t.Errorf("expected SocialToken 'backup-token-abcdef123456', got %q", cfg.SocialToken)
	}
	if cfg.SocialUserID != "user-backup-123" {
		t.Errorf("expected SocialUserID 'user-backup-123', got %q", cfg.SocialUserID)
	}
	if cfg.SocialEmail != "adv@tamriel.org" {
		t.Errorf("expected SocialEmail 'adv@tamriel.org', got %q", cfg.SocialEmail)
	}
	if cfg.SocialPrivacyMode != "friends_only" {
		t.Errorf("expected SocialPrivacyMode 'friends_only', got %q", cfg.SocialPrivacyMode)
	}

	// Assert that .mundus_identity.json was NOT extracted onto disk in SavedVariables
	extractedIdentityPath := filepath.Join(svDir, ".mundus_identity.json")
	if _, err := os.Stat(extractedIdentityPath); !os.IsNotExist(err) {
		t.Errorf("expected .mundus_identity.json to NOT exist on disk in SavedVariables, but it was found")
	}
}

func TestGetGDriveClientWithAccount(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/v1/account/providers/google/token" {
			_ = json.NewEncoder(w).Encode(account.GoogleDriveTokenResponse{
				Provider:      "google",
				AccessToken:   "ya29.account-gdrive",
				ExpiresIn:     3600,
				TokenType:     "Bearer",
				HasDriveScope: true,
			})
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer ts.Close()

	accClient := account.NewClient("acc-session-tok")
	accClient.SetBaseURL(ts.URL)

	gdAccountDest := store.CloudDestination{
		ID:         "gd-acc",
		Provider:   "gdrive",
		Enabled:    true,
		UseAccount: true,
	}

	// 1. GitLab-only user without OAuthToken should get link prompt error
	stGitLabOnly := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled:  true,
			MundusAccountEnabled: true,
			AccountSessionToken:  "acc-session-tok",
			AccountLinkedProviders: []store.AccountLinkedProvider{
				{Provider: "gitlab", AccountID: "123"},
			},
			CloudDestinations: []store.CloudDestination{gdAccountDest},
		},
	}
	if _, err := GetGDriveClientForDestination(context.Background(), stGitLabOnly, accClient, gdAccountDest); err == nil || !strings.Contains(err.Error(), "linking your Google account") {
		t.Fatalf("expected link Google prompt error, got: %v", err)
	}

	// 2. Linked Google user with drive scope gets an authenticated HTTP client
	stGoogleLinked := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled:  true,
			MundusAccountEnabled: true,
			AccountSessionToken:  "acc-session-tok",
			AccountLinkedProviders: []store.AccountLinkedProvider{
				{Provider: "google", AccountID: "g-1", HasDriveScope: true},
			},
			CloudDestinations: []store.CloudDestination{gdAccountDest},
		},
	}
	cli, err := GetGDriveClientForDestination(context.Background(), stGoogleLinked, accClient, gdAccountDest)
	if err != nil {
		t.Fatalf("GetGDriveClientForDestination failed: %v", err)
	}
	if cli == nil {
		t.Fatal("expected non-nil http client")
	}
}

func TestManager_5TogglesAndEncryptionRoundTrip(t *testing.T) {
	tempDir := t.TempDir()
	addonDir := filepath.Join(tempDir, "ESO", "AddOns")
	svDir := filepath.Join(tempDir, "ESO", "SavedVariables")
	profilesDir := filepath.Join(tempDir, "profiles")
	backupDir := filepath.Join(tempDir, "backups")
	os.MkdirAll(addonDir, 0755)
	os.MkdirAll(svDir, 0755)
	os.MkdirAll(profilesDir, 0755)

	os.WriteFile(filepath.Join(svDir, "Bandits.lua"), []byte("sv-v1"), 0644)
	os.WriteFile(filepath.Join(profilesDir, "profiles.json"), []byte(`[{"id":"p1","name":"Trial"}]`), 0644)
	os.WriteFile(filepath.Join(filepath.Dir(addonDir), "AddOnSettings.txt"), []byte("Bandits 1"), 0644)

	vaultKey, headerJSON, err := SetupVaultEncryption("my-passphrase", "tok-secret")
	if err != nil {
		t.Fatalf("SetupVaultEncryption failed: %v", err)
	}

	st := &mockStorerForBackup{
		config: store.Config{
			BackupPath: backupDir,
			Contexts: map[string]store.Context{
				"Live": {Name: "Live", AddonPath: addonDir, SavedVariablesPath: svDir},
			},
			Theme:                       "dark",
			VendorWatchlist:             []domain.VendorWatchItem{{ID: "w1", Pattern: "Mother's Sorrow"}},
			BackupIncludeSocialIdentity: false,
			BackupEncryptionEnabled:     true,
			BackupVaultKey:              vaultKey,
			BackupEnvelopeHeader:        headerJSON,
			SocialHandle:                "kept_private",
			SocialToken:                 "secret-token-not-backed-up",
		},
		context: "Live",
		installed: []domain.Addon{
			{Metadata: domain.AddonMetadata{ID: "1234", Name: "Bandits UI", Version: "1.0"}},
		},
	}

	mgr := NewManager(st)
	mgr.SetProfilesDir(profilesDir)

	if err := mgr.CreateBackup("encrypted_full.zip"); err != nil {
		t.Fatalf("CreateBackup failed: %v", err)
	}

	// Simulate Machine #2 without vault key and without installed addons
	st2 := &mockStorerForBackup{
		config: store.Config{
			BackupPath: backupDir,
			Contexts: map[string]store.Context{
				"Live": {Name: "Live", AddonPath: filepath.Join(tempDir, "M2", "AddOns"), SavedVariablesPath: filepath.Join(tempDir, "M2", "SavedVariables")},
			},
		},
		context: "Live",
	}
	os.MkdirAll(st2.config.Contexts["Live"].AddonPath, 0755)
	os.MkdirAll(st2.config.Contexts["Live"].SavedVariablesPath, 0755)
	profilesDir2 := filepath.Join(tempDir, "profiles2")

	mgr2 := NewManager(st2)
	mgr2.SetProfilesDir(profilesDir2)

	// Should fail with ErrVaultLocked when vault key is absent
	if _, err := mgr2.RestoreBackupWithResult("encrypted_full.zip"); !errors.Is(err, ErrVaultLocked) {
		t.Fatalf("expected ErrVaultLocked, got %v", err)
	}

	// Unlock using the recovery secret stored in BackupEnvelopeHeader (populated when locked)
	unlockedKey, err := UnlockVaultKey(st2.config.BackupEnvelopeHeader, "tok-secret")
	if err != nil {
		t.Fatalf("UnlockVaultKey failed: %v", err)
	}
	st2.config.BackupVaultKey = unlockedKey

	res, err := mgr2.RestoreBackupWithResult("encrypted_full.zip")
	if err != nil {
		t.Fatalf("RestoreBackupWithResult failed after unlock: %v", err)
	}
	if len(res.MissingAddonIDs) != 1 || res.MissingAddonIDs[0] != "1234" {
		t.Errorf("expected MissingAddonIDs [1234], got %v", res.MissingAddonIDs)
	}
	if res.IdentityRestored {
		t.Errorf("expected IdentityRestored=false when BackupIncludeSocialIdentity is false")
	}
	if st2.config.SocialToken != "" {
		t.Errorf("expected SocialToken to remain empty when BackupIncludeSocialIdentity is false")
	}
	if st2.config.Theme != "dark" || len(st2.config.VendorWatchlist) != 1 {
		t.Errorf("expected preferences & watchlist restored, got theme=%q watchlist=%v", st2.config.Theme, st2.config.VendorWatchlist)
	}
	if _, err := os.Stat(filepath.Join(profilesDir2, "profiles.json")); err != nil {
		t.Errorf("expected profiles.json restored: %v", err)
	}
	if data, err := os.ReadFile(filepath.Join(st2.config.Contexts["Live"].SavedVariablesPath, "Bandits.lua")); err != nil || string(data) != "sv-v1" {
		t.Errorf("expected SavedVariables restored, got %q err=%v", string(data), err)
	}
}

func TestCloudBackups_PrivacyOptOutEnforcement(t *testing.T) {
	serverHit := false
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		serverHit = true
		w.WriteHeader(http.StatusOK)
	}))
	defer ts.Close()

	st := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled: false,
			CloudDestinations: []store.CloudDestination{
				{
					ID:          "s3-1",
					Provider:    "s3",
					Enabled:     true,
					SyncEnabled: true,
					S3Config: &store.S3Config{
						Bucket:    "bkt",
						Region:    "us-east-1",
						AccessKey: "ak",
						SecretKey: "sk",
						Endpoint:  ts.URL,
					},
				},
			},
		},
	}
	mgr := NewManager(st)
	if _, _, err := mgr.GetStorageLocation(); !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut, got %v", err)
	}
	if serverHit {
		t.Fatal("expected S3 endpoint not to be contacted when cloud_backups_enabled=false")
	}
}
