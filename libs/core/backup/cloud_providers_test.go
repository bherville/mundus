package backup

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/dropbox/dropbox-sdk-go-unofficial/v6/dropbox"
	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestOneDriveStorage_LifecycleAndUploadSession(t *testing.T) {
	var mu sync.Mutex
	files := make(map[string][]byte)
	folderCreated := false
	uploadSessionUsed := false

	var ts *httptest.Server
	ts = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()

		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/v1.0/me/drive/root:/MundusBackups/Live:":
			if !folderCreated {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]string{"webUrl": "https://onedrive.live.com/?id=123"})

		case r.Method == http.MethodPost && r.URL.Path == "/v1.0/me/drive/root/children":
			_ = json.NewEncoder(w).Encode(map[string]string{"id": "f1", "webUrl": "https://onedrive.live.com/?id=f1"})

		case r.Method == http.MethodPost && r.URL.Path == "/v1.0/me/drive/root:/MundusBackups:/children":
			folderCreated = true
			_ = json.NewEncoder(w).Encode(map[string]string{"id": "f2", "webUrl": "https://onedrive.live.com/?id=live"})

		case r.Method == http.MethodPut && strings.HasSuffix(r.URL.Path, ":/content"):
			name := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/v1.0/me/drive/root:/MundusBackups/Live/"), ":/content")
			data, _ := io.ReadAll(r.Body)
			files[name] = data
			w.WriteHeader(http.StatusCreated)
			_ = json.NewEncoder(w).Encode(map[string]string{"id": "item-" + name})

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, ":/createUploadSession"):
			uploadSessionUsed = true
			name := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/v1.0/me/drive/root:/MundusBackups/Live/"), ":/createUploadSession")
			_ = json.NewEncoder(w).Encode(map[string]string{
				"uploadUrl": ts.URL + "/upload-session/" + name,
			})

		case r.Method == http.MethodPut && strings.HasPrefix(r.URL.Path, "/upload-session/"):
			name := strings.TrimPrefix(r.URL.Path, "/upload-session/")
			chunk, _ := io.ReadAll(r.Body)
			files[name] = append(files[name], chunk...)
			w.WriteHeader(http.StatusAccepted)

		case r.Method == http.MethodGet && strings.HasSuffix(r.URL.Path, ":/children"):
			if r.URL.Query().Get("page") == "2" {
				_ = json.NewEncoder(w).Encode(map[string]interface{}{
					"value": []map[string]interface{}{
						{"id": "2", "name": "large.zip", "size": len(files["large.zip"]), "lastModifiedDateTime": time.Now().UTC().Format(time.RFC3339)},
					},
				})
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"value": []map[string]interface{}{
					{"id": "1", "name": "small.zip", "size": len(files["small.zip"]), "lastModifiedDateTime": time.Now().UTC().Format(time.RFC3339)},
					{"id": "d1", "name": "subfolder", "folder": map[string]interface{}{}},
				},
				"@odata.nextLink": ts.URL + "/v1.0/me/drive/root:/MundusBackups/Live:/children?page=2",
			})

		case r.Method == http.MethodGet && strings.HasSuffix(r.URL.Path, ":/content"):
			name := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/v1.0/me/drive/root:/MundusBackups/Live/"), ":/content")
			data, ok := files[name]
			if !ok {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			_, _ = w.Write(data)

		case r.Method == http.MethodDelete && strings.HasPrefix(r.URL.Path, "/v1.0/me/drive/root:/MundusBackups/Live/"):
			name := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/v1.0/me/drive/root:/MundusBackups/Live/"), ":")
			delete(files, name)
			w.WriteHeader(http.StatusNoContent)

		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer ts.Close()

	st := &mockStorerForBackup{
		config: store.Config{CloudBackupsEnabled: true},
	}
	guardedClient := newGuardedCloudHTTPClient(context.Background(), st)
	od, err := NewOneDriveStorageWithClients(context.Background(), guardedClient, guardedClient, ts.URL+"/v1.0", "MundusBackups/Live")
	if err != nil {
		t.Fatalf("NewOneDriveStorageWithClients failed: %v", err)
	}

	loc, typ := od.GetStorageLocation()
	if typ != "url" || !strings.Contains(loc, "onedrive.live.com") {
		t.Fatalf("unexpected storage location: %q %q", loc, typ)
	}

	// Small upload
	if err := od.Write("small.zip", strings.NewReader("hello-onedrive")); err != nil {
		t.Fatalf("Write small.zip failed: %v", err)
	}

	// Large (>4 MiB) resumable upload session
	largeData := bytes.Repeat([]byte("A"), oneDriveSimpleUploadLimit+512)
	if err := od.Write("large.zip", bytes.NewReader(largeData)); err != nil {
		t.Fatalf("Write large.zip failed: %v", err)
	}
	if !uploadSessionUsed {
		t.Fatal("expected large.zip to use Graph upload session")
	}

	// Paginated list
	list, err := od.List()
	if err != nil {
		t.Fatalf("List failed: %v", err)
	}
	if len(list) != 2 {
		t.Fatalf("expected 2 files across paginated response, got %d (%+v)", len(list), list)
	}

	// Read back large.zip
	rc, err := od.Read("large.zip")
	if err != nil {
		t.Fatalf("Read large.zip failed: %v", err)
	}
	readBack, _ := io.ReadAll(rc)
	_ = rc.Close()
	if !bytes.Equal(readBack, largeData) {
		t.Fatalf("downloaded large.zip mismatch: got %d bytes, want %d", len(readBack), len(largeData))
	}

	// Delete small.zip
	if err := od.Delete("small.zip"); err != nil {
		t.Fatalf("Delete failed: %v", err)
	}

	// Privacy opt-out blocks subsequent HTTP request before hitting server
	st.config.CloudBackupsEnabled = false
	if _, err := od.List(); !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut when CloudBackupsEnabled=false, got %v", err)
	}
}

func TestDropboxStorage_LifecycleAndPrivacyGuard(t *testing.T) {
	var mu sync.Mutex
	files := make(map[string][]byte)

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()

		switch r.URL.Path {
		case "/api/files/list_folder":
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"entries": []map[string]interface{}{
					{
						".tag":            "file",
						"id":              "id:1",
						"name":            "snap1.zip",
						"path_lower":      "/mundusbackups/live/snap1.zip",
						"path_display":    "/MundusBackups/Live/snap1.zip",
						"size":            len(files["/MundusBackups/Live/snap1.zip"]),
						"client_modified": "2026-11-22T12:00:00Z",
						"server_modified": "2026-11-22T12:00:00Z",
						"rev":             "0123456789abcdef",
						"is_downloadable": true,
					},
				},
				"cursor":   "cur-1",
				"has_more": true,
			})
		case "/api/files/list_folder/continue":
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"entries": []map[string]interface{}{
					{
						".tag":            "file",
						"id":              "id:2",
						"name":            "snap2.zip",
						"path_lower":      "/mundusbackups/live/snap2.zip",
						"path_display":    "/MundusBackups/Live/snap2.zip",
						"size":            len(files["/MundusBackups/Live/snap2.zip"]),
						"client_modified": "2026-11-22T12:05:00Z",
						"server_modified": "2026-11-22T12:05:00Z",
						"rev":             "fedcba9876543210",
						"is_downloadable": true,
					},
				},
				"cursor":   "cur-2",
				"has_more": false,
			})
		case "/content/files/upload":
			var arg struct {
				Path string `json:"path"`
			}
			_ = json.Unmarshal([]byte(r.Header.Get("Dropbox-API-Arg")), &arg)
			data, _ := io.ReadAll(r.Body)
			files[arg.Path] = data
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"id":              "id:up",
				"name":            filepath.Base(arg.Path),
				"path_lower":      strings.ToLower(arg.Path),
				"path_display":    arg.Path,
				"size":            len(data),
				"client_modified": "2026-11-22T12:00:00Z",
				"server_modified": "2026-11-22T12:00:00Z",
				"rev":             "0123456789abcdef",
				"is_downloadable": true,
			})
		case "/content/files/download":
			var arg struct {
				Path string `json:"path"`
			}
			_ = json.Unmarshal([]byte(r.Header.Get("Dropbox-API-Arg")), &arg)
			data, ok := files[arg.Path]
			if !ok {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			w.Header().Set("Dropbox-Api-Result", fmt.Sprintf(`{"id":"id:up","name":%q,"size":%d,"client_modified":"2026-11-22T12:00:00Z","server_modified":"2026-11-22T12:00:00Z","rev":"0123456789abcdef","is_downloadable":true}`, filepath.Base(arg.Path), len(data)))
			_, _ = w.Write(data)
		case "/api/files/delete_v2":
			var arg struct {
				Path string `json:"path"`
			}
			_ = json.NewDecoder(r.Body).Decode(&arg)
			delete(files, arg.Path)
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"metadata": map[string]interface{}{
					".tag":            "file",
					"id":              "id:del",
					"name":            filepath.Base(arg.Path),
					"client_modified": "2026-11-22T12:00:00Z",
					"server_modified": "2026-11-22T12:00:00Z",
					"rev":             "0123456789abcdef",
					"size":            0,
					"is_downloadable": true,
				},
			})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer ts.Close()

	st := &mockStorerForBackup{
		config: store.Config{CloudBackupsEnabled: true},
	}
	guardedClient := newGuardedCloudHTTPClient(context.Background(), st)
	dbx := NewDropboxStorageWithConfig(dropbox.Config{
		Client: guardedClient,
		URLGenerator: func(hostType, namespace, route string) string {
			return fmt.Sprintf("%s/%s/%s/%s", ts.URL, hostType, namespace, route)
		},
	}, "MundusBackups/Live")

	loc, typ := dbx.GetStorageLocation()
	if typ != "url" || loc != "https://www.dropbox.com/home/MundusBackups/Live" {
		t.Fatalf("unexpected Dropbox storage location: %q %q", loc, typ)
	}

	if err := dbx.Write("snap1.zip", strings.NewReader("dropbox-data-1")); err != nil {
		t.Fatalf("Write snap1.zip failed: %v", err)
	}
	if err := dbx.Write("snap2.zip", strings.NewReader("dropbox-data-2")); err != nil {
		t.Fatalf("Write snap2.zip failed: %v", err)
	}

	list, err := dbx.List()
	if err != nil {
		t.Fatalf("List failed: %v", err)
	}
	if len(list) != 2 {
		t.Fatalf("expected 2 Dropbox files across continuation cursor, got %d", len(list))
	}

	rc, err := dbx.Read("snap1.zip")
	if err != nil {
		t.Fatalf("Read failed: %v", err)
	}
	got, _ := io.ReadAll(rc)
	_ = rc.Close()
	if string(got) != "dropbox-data-1" {
		t.Fatalf("unexpected content: %q", string(got))
	}

	if err := dbx.Delete("snap1.zip"); err != nil {
		t.Fatalf("Delete failed: %v", err)
	}

	// Privacy opt-out blocks requests
	st.config.CloudBackupsEnabled = false
	if _, err := dbx.List(); !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut when CloudBackupsEnabled=false, got %v", err)
	}
}

func TestAzureStorage_LifecycleAndPrivacyGuard(t *testing.T) {
	var mu sync.Mutex
	blobs := make(map[string][]byte)

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()

		// Container operations: /<container>?restype=container
		if r.URL.Path == "/mundus-test" && r.URL.Query().Get("restype") == "container" {
			if r.URL.Query().Get("comp") == "list" {
				w.Header().Set("Content-Type", "application/xml")
				var sb strings.Builder
				sb.WriteString(`<?xml version="1.0" encoding="utf-8"?><EnumerationResults><Blobs>`)
				for name, data := range blobs {
					sb.WriteString(fmt.Sprintf(
						`<Blob><Name>%s</Name><Properties><Content-Length>%d</Content-Length><Last-Modified>%s</Last-Modified></Properties></Blob>`,
						name, len(data), time.Now().UTC().Format(http.TimeFormat),
					))
				}
				sb.WriteString(`</Blobs></EnumerationResults>`)
				_, _ = w.Write([]byte(sb.String()))
				return
			}
			if r.Method == http.MethodPut {
				w.WriteHeader(http.StatusCreated)
				return
			}
		}

		// Blob operations: /<container>/<blob>
		if strings.HasPrefix(r.URL.Path, "/mundus-test/") {
			blobName := strings.TrimPrefix(r.URL.Path, "/mundus-test/")
			switch r.Method {
			case http.MethodPut:
				data, _ := io.ReadAll(r.Body)
				blobs[blobName] = data
				w.WriteHeader(http.StatusCreated)
			case http.MethodGet:
				data, ok := blobs[blobName]
				if !ok {
					w.WriteHeader(http.StatusNotFound)
					return
				}
				w.Header().Set("Content-Length", fmt.Sprintf("%d", len(data)))
				_, _ = w.Write(data)
			case http.MethodDelete:
				delete(blobs, blobName)
				w.WriteHeader(http.StatusAccepted)
			}
			return
		}

		w.WriteHeader(http.StatusNotFound)
	}))
	defer ts.Close()

	st := &mockStorerForBackup{
		config: store.Config{CloudBackupsEnabled: true},
	}

	az, err := NewAzureStorageWithStorer(context.Background(), store.AzureStorageConfig{
		AccountName: "devstoreaccount1",
		Container:   "mundus-test",
		AuthMode:    "sas_token",
		SASToken:    "sv=2023-01-03&sig=mock",
		Endpoint:    ts.URL,
	}, "MundusBackups/Live", st)
	if err != nil {
		t.Fatalf("NewAzureStorageWithStorer failed: %v", err)
	}

	if err := az.Write("backup.zip", strings.NewReader("azure-blob-payload")); err != nil {
		t.Fatalf("Azure Write failed: %v", err)
	}

	list, err := az.List()
	if err != nil {
		t.Fatalf("Azure List failed: %v", err)
	}
	if len(list) != 1 || list[0].Filename != "backup.zip" {
		t.Fatalf("unexpected Azure list: %+v", list)
	}

	rc, err := az.Read("backup.zip")
	if err != nil {
		t.Fatalf("Azure Read failed: %v", err)
	}
	got, _ := io.ReadAll(rc)
	_ = rc.Close()
	if string(got) != "azure-blob-payload" {
		t.Fatalf("unexpected Azure content: %q", string(got))
	}

	if err := az.Delete("backup.zip"); err != nil {
		t.Fatalf("Azure Delete failed: %v", err)
	}

	// Privacy opt-out blocks requests
	st.config.CloudBackupsEnabled = false
	if _, err := az.List(); !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut when CloudBackupsEnabled=false, got %v", err)
	}
}

func TestGetOneDriveClientWithAccount_UsesLinkedMicrosoftToken(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/v1/account/providers/microsoft/token" {
			_ = json.NewEncoder(w).Encode(account.OneDriveTokenResponse{
				Provider:         "microsoft",
				AccessToken:      "ms-delegated-token",
				ExpiresIn:        3600,
				TokenType:        "Bearer",
				HasOneDriveScope: true,
			})
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer ts.Close()

	accClient := account.NewClient("session-tok")
	accClient.SetBaseURL(ts.URL)

	st := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled:  true,
			MundusAccountEnabled: true,
			AccountSessionToken:  "session-tok",
			AccountLinkedProviders: []store.AccountLinkedProvider{
				{Provider: "microsoft", AccountID: "ms-1", HasOneDriveScope: true},
			},
		},
	}

	cli, err := GetOneDriveClientForDestination(context.Background(), st, accClient, store.CloudDestination{
		ID:         "od-1",
		Provider:   "onedrive",
		UseAccount: true,
	})
	if err != nil {
		t.Fatalf("GetOneDriveClientForDestination failed: %v", err)
	}
	if cli == nil {
		t.Fatal("expected non-nil http.Client")
	}
}

func TestManager_MultiDestinationManualBackupUploadDeleteAndSync(t *testing.T) {
	tmp := t.TempDir()
	svDir := filepath.Join(tmp, "SavedVariables")
	addonDir := filepath.Join(tmp, "AddOns")
	bakDir := filepath.Join(tmp, "local_backups")
	profDir := filepath.Join(tmp, "profiles")
	dest1Dir := filepath.Join(tmp, "remote_gdrive")
	dest2Dir := filepath.Join(tmp, "remote_azure")
	dest3Dir := filepath.Join(tmp, "remote_dropbox")
	for _, d := range []string{svDir, addonDir, bakDir, profDir, dest1Dir, dest2Dir, dest3Dir} {
		_ = os.MkdirAll(d, 0755)
	}
	_ = os.WriteFile(filepath.Join(svDir, "Test.lua"), []byte("initial-sv"), 0644)

	rem1, _ := NewLocalStorage(dest1Dir)
	rem2, _ := NewLocalStorage(dest2Dir)
	rem3, _ := NewLocalStorage(dest3Dir)

	st := &mockStorerForBackup{
		context: "Live",
		installed: []domain.Addon{
			{Metadata: domain.AddonMetadata{ID: "100", Name: "Addon100"}},
		},
		config: store.Config{
			CloudBackupsEnabled: true,
			BackupPath:          bakDir,
			SyncRetentionCount:  5,
			Contexts: map[string]store.Context{
				"Live": {Name: "Live", AddonPath: addonDir, SavedVariablesPath: svDir},
			},
			CloudDestinations: []store.CloudDestination{
				{ID: "dest-gdrive", Name: "My Google Drive", Provider: "gdrive", Enabled: true, SyncEnabled: true},
				{ID: "dest-azure", Name: "Azure Vault", Provider: "azure", Enabled: true, SyncEnabled: true},
				{ID: "dest-dropbox", Name: "Dropbox Archive", Provider: "dropbox", Enabled: true, SyncEnabled: false},
			},
		},
	}

	mgr := NewManager(st)
	mgr.SetProfilesDir(profDir)
	mgr.SetCloudStorageOverrides(map[string]Storage{
		"dest-gdrive":  rem1,
		"dest-azure":   rem2,
		"dest-dropbox": rem3,
	})

	// 1. Manual backup to Local + Dropbox ONLY (not gdrive or azure)
	opRes, err := mgr.CreateBackupToDestinations("manual_subset.zip", []string{"local", "dest-dropbox"})
	if err != nil {
		t.Fatalf("CreateBackupToDestinations failed: %v", err)
	}
	if len(opRes.Results) != 2 {
		t.Fatalf("expected 2 target results, got %d", len(opRes.Results))
	}
	if _, err := os.Stat(filepath.Join(dest3Dir, "manual_subset.zip")); err != nil {
		t.Fatalf("expected manual_subset.zip in Dropbox remote: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dest1Dir, "manual_subset.zip")); !os.IsNotExist(err) {
		t.Fatalf("did not expect manual_subset.zip in GDrive remote")
	}

	// 2. Upload existing snapshot to Azure
	upRes, err := mgr.UploadBackupToDestinations("manual_subset.zip", []string{"dest-azure"})
	if err != nil || len(upRes.Results) != 1 || !upRes.Results[0].Success {
		t.Fatalf("UploadBackupToDestinations failed: err=%v res=%+v", err, upRes)
	}

	// 3. ListBackups surfaces aggregated destinations & providers
	list, err := mgr.ListBackups()
	if err != nil {
		t.Fatalf("ListBackups failed: %v", err)
	}
	if len(list) != 1 || list[0].Location != "synced" {
		t.Fatalf("expected 1 synced snapshot, got %+v", list)
	}
	if len(list[0].Destinations) != 3 { // local, dest-azure, dest-dropbox
		t.Fatalf("expected 3 destinations on snapshot, got %v", list[0].Destinations)
	}

	// 4. Delete from Azure only -> still remains in Local & Dropbox
	if _, err := mgr.DeleteBackupFromDestinations("manual_subset.zip", []string{"dest-azure"}); err != nil {
		t.Fatalf("DeleteBackupFromDestinations failed: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dest2Dir, "manual_subset.zip")); !os.IsNotExist(err) {
		t.Fatalf("expected manual_subset.zip deleted from Azure")
	}
	if _, err := os.Stat(filepath.Join(dest3Dir, "manual_subset.zip")); err != nil {
		t.Fatalf("expected manual_subset.zip preserved in Dropbox")
	}

	// 5. Multi-destination Sync push fans out to SyncEnabled destinations (gdrive + azure) and skips dropbox
	syncRes, err := mgr.Sync("auto")
	if err != nil {
		t.Fatalf("Multi-destination Sync push failed: %v", err)
	}
	if syncRes.Action != "pushed" || syncRes.Revision != 1 || len(syncRes.DestinationResults) != 2 {
		t.Fatalf("unexpected multi-destination sync result: %+v", syncRes)
	}
	if _, err := os.Stat(filepath.Join(dest1Dir, syncManifestFilename)); err != nil {
		t.Fatalf("expected sync manifest in gdrive: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dest2Dir, syncManifestFilename)); err != nil {
		t.Fatalf("expected sync manifest in azure: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dest3Dir, syncManifestFilename)); !os.IsNotExist(err) {
		t.Fatalf("did not expect sync manifest in non-sync dropbox destination")
	}

	// 6. Second machine pulls from highest revision & mirrors to lagging remote
	m2SV := filepath.Join(tmp, "m2_sv")
	m2Addon := filepath.Join(tmp, "m2_addon")
	m2Bak := filepath.Join(tmp, "m2_bak")
	m2Prof := filepath.Join(tmp, "m2_prof")
	for _, d := range []string{m2SV, m2Addon, m2Bak, m2Prof} {
		_ = os.MkdirAll(d, 0755)
	}
	// Advance rem1 to revision 2 while rem2 stays at revision 1
	_ = os.WriteFile(filepath.Join(svDir, "Test.lua"), []byte("rev2-sv"), 0644)
	if _, err := mgr.SyncDestination("dest-gdrive", "push"); err != nil {
		t.Fatalf("SyncDestination gdrive push failed: %v", err)
	}

	st2 := &mockStorerForBackup{
		context: "Live",
		config: store.Config{
			CloudBackupsEnabled: true,
			BackupPath:          m2Bak,
			Contexts: map[string]store.Context{
				"Live": {Name: "Live", AddonPath: m2Addon, SavedVariablesPath: m2SV},
			},
			CloudDestinations: st.config.CloudDestinations[:2], // gdrive (rev 2) + azure (rev 1)
		},
	}
	mgr2 := NewManager(st2)
	mgr2.SetProfilesDir(m2Prof)
	mgr2.SetCloudStorageOverrides(map[string]Storage{
		"dest-gdrive": rem1,
		"dest-azure":  rem2,
	})

	pullRes, err := mgr2.Sync("auto")
	if err != nil {
		t.Fatalf("Machine 2 Sync pull failed: %v", err)
	}
	if pullRes.Action != "pulled" || pullRes.Revision != 2 {
		t.Fatalf("expected pull of rev 2, got %+v", pullRes)
	}
	if got, _ := os.ReadFile(filepath.Join(m2SV, "Test.lua")); string(got) != "rev2-sv" {
		t.Fatalf("expected SavedVariables updated to rev2-sv, got %q", string(got))
	}
	// Lagging rem2 should now have been mirrored to rev 2
	m2Rem2Manifest, err := mgr2.readRemoteManifest(rem2)
	if err != nil || m2Rem2Manifest.Revision != 2 {
		t.Fatalf("expected azure destination mirrored to rev 2, got err=%v manifest=%+v", err, m2Rem2Manifest)
	}
}

func TestDisconnectCloudDestination_ParityAndJSON(t *testing.T) {
	// 1. JSON marshaling of CloudDestination{UseAccount: false} must explicitly emit "use_account":false
	rawJSON, err := json.Marshal(store.CloudDestination{
		ID:         "od-1",
		Provider:   "onedrive",
		UseAccount: false,
	})
	if err != nil {
		t.Fatalf("json.Marshal failed: %v", err)
	}
	if !strings.Contains(string(rawJSON), `"use_account":false`) {
		t.Fatalf("expected JSON to contain %q, got %s", `"use_account":false`, string(rawJSON))
	}

	// 2. Disconnecting Google Drive & OneDrive clears OAuthToken and sets UseAccount = false
	st := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled:  true,
			MundusAccountEnabled: true,
			AccountSessionToken:  "session-tok",
			AccountLinkedProviders: []store.AccountLinkedProvider{
				{Provider: "google", AccountID: "g-1", HasDriveScope: true},
				{Provider: "microsoft", AccountID: "ms-1", HasOneDriveScope: true},
			},
			CloudDestinations: []store.CloudDestination{
				{
					ID:         "gd-1",
					Name:       "My Google Drive",
					Provider:   "gdrive",
					Enabled:    true,
					UseAccount: true,
					OAuthToken: `{"access_token":"tok"}`,
				},
				{
					ID:         "od-1",
					Name:       "My OneDrive",
					Provider:   "onedrive",
					Enabled:    true,
					UseAccount: true,
				},
			},
		},
	}

	if err := DisconnectCloudDestination(st, "gd-1"); err != nil {
		t.Fatalf("DisconnectCloudDestination gd-1 failed: %v", err)
	}
	if err := DisconnectCloudDestination(st, "od-1"); err != nil {
		t.Fatalf("DisconnectCloudDestination od-1 failed: %v", err)
	}

	cfg, err := st.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed: %v", err)
	}

	gd, _, ok := cfg.FindCloudDestination("gd-1")
	if !ok {
		t.Fatal("expected gd-1 destination to remain configured")
	}
	if gd.OAuthToken != "" || gd.UseAccount {
		t.Fatalf("expected gd-1 disconnected (OAuthToken empty, UseAccount false), got %+v", gd)
	}

	od, _, ok := cfg.FindCloudDestination("od-1")
	if !ok {
		t.Fatal("expected od-1 destination to remain configured")
	}
	if od.OAuthToken != "" || od.UseAccount {
		t.Fatalf("expected od-1 disconnected (OAuthToken empty, UseAccount false), got %+v", od)
	}

	// 3. Disconnected destinations must not silently fall back to Mundus Account tokens
	if _, err := GetGDriveClientForDestination(context.Background(), st, nil, gd); err == nil {
		t.Fatal("expected error for disconnected gdrive destination")
	}
	if _, err := GetOneDriveClientForDestination(context.Background(), st, nil, od); err == nil {
		t.Fatal("expected error for disconnected onedrive destination")
	}
}
