package backup

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestSync_MultiMachineLifecycleAndConflict(t *testing.T) {
	tempDir := t.TempDir()
	cloudDir := filepath.Join(tempDir, "cloud_shared")
	cloudStorage, err := NewLocalStorage(cloudDir)
	if err != nil {
		t.Fatalf("NewLocalStorage failed: %v", err)
	}

	// Machine 1 setup
	m1Addon := filepath.Join(tempDir, "m1", "AddOns")
	m1SV := filepath.Join(tempDir, "m1", "SavedVariables")
	m1Prof := filepath.Join(tempDir, "m1", "profiles")
	m1Bak := filepath.Join(tempDir, "m1", "backups")
	os.MkdirAll(m1Addon, 0755)
	os.MkdirAll(m1SV, 0755)
	os.MkdirAll(m1Prof, 0755)
	os.WriteFile(filepath.Join(m1SV, "Addon.lua"), []byte("pc1-initial"), 0644)

	st1 := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled: true,
			CloudDestinations: []store.CloudDestination{
				{ID: "gd-1", Provider: "gdrive", Enabled: true, SyncEnabled: true},
			},
			BackupPath:          m1Bak,
			SyncRetentionCount:  2,
			Contexts: map[string]store.Context{
				"Live": {Name: "Live", AddonPath: m1Addon, SavedVariablesPath: m1SV},
			},
		},
		context: "Live",
		installed: []domain.Addon{
			{Metadata: domain.AddonMetadata{ID: "addon-1", Name: "Master Merchant"}},
		},
	}
	mgr1 := NewManager(st1)
	mgr1.SetProfilesDir(m1Prof)
	mgr1.SetCloudStorageOverride(cloudStorage)

	// 1. Machine 1 checks status -> ahead (no remote manifest yet), then auto-pushes rev 1
	status1, err := mgr1.CheckSyncStatus()
	if err != nil {
		t.Fatalf("CheckSyncStatus 1 failed: %v", err)
	}
	if status1.State != "ahead" {
		t.Fatalf("expected status1.State == 'ahead', got %q", status1.State)
	}

	res1, err := mgr1.Sync("auto")
	if err != nil {
		t.Fatalf("Sync 1 auto-push failed: %v", err)
	}
	if res1.Action != "pushed" || res1.Revision != 1 {
		t.Fatalf("expected pushed rev 1, got %+v", res1)
	}

	// Machine 2 setup (fresh machine)
	m2Addon := filepath.Join(tempDir, "m2", "AddOns")
	m2SV := filepath.Join(tempDir, "m2", "SavedVariables")
	m2Prof := filepath.Join(tempDir, "m2", "profiles")
	m2Bak := filepath.Join(tempDir, "m2", "backups")
	os.MkdirAll(m2Addon, 0755)
	os.MkdirAll(m2SV, 0755)
	os.MkdirAll(m2Prof, 0755)

	st2 := &mockStorerForBackup{
		config: store.Config{
			CloudBackupsEnabled: true,
			CloudDestinations: []store.CloudDestination{
				{ID: "gd-1", Provider: "gdrive", Enabled: true, SyncEnabled: true},
			},
			BackupPath:          m2Bak,
			SyncRetentionCount:  2,
			Contexts: map[string]store.Context{
				"Live": {Name: "Live", AddonPath: m2Addon, SavedVariablesPath: m2SV},
			},
		},
		context: "Live",
	}
	mgr2 := NewManager(st2)
	mgr2.SetProfilesDir(m2Prof)
	mgr2.SetCloudStorageOverride(cloudStorage)

	// 2. Machine 2 sees "behind" and auto-pulls rev 1, returning missing addon ID "addon-1"
	status2, err := mgr2.CheckSyncStatus()
	if err != nil {
		t.Fatalf("CheckSyncStatus 2 failed: %v", err)
	}
	if status2.State != "behind" {
		t.Fatalf("expected status2.State == 'behind', got %q", status2.State)
	}

	res2, err := mgr2.Sync("auto")
	if err != nil {
		t.Fatalf("Sync 2 auto-pull failed: %v", err)
	}
	if res2.Action != "pulled" || res2.Revision != 1 {
		t.Fatalf("expected pulled rev 1, got %+v", res2)
	}
	if len(res2.MissingAddonIDs) != 1 || res2.MissingAddonIDs[0] != "addon-1" {
		t.Fatalf("expected missing addon 'addon-1', got %v", res2.MissingAddonIDs)
	}
	if got, _ := os.ReadFile(filepath.Join(m2SV, "Addon.lua")); string(got) != "pc1-initial" {
		t.Fatalf("expected Machine 2 SavedVariables to match 'pc1-initial', got %q", string(got))
	}

	// 3. Offline Conflict: Machine 1 edits and pushes rev 2; Machine 2 edits locally offline
	os.WriteFile(filepath.Join(m1SV, "Addon.lua"), []byte("pc1-rev2"), 0644)
	if _, err := mgr1.Sync("auto"); err != nil {
		t.Fatalf("Sync 1 rev 2 failed: %v", err)
	}

	os.WriteFile(filepath.Join(m2SV, "Addon.lua"), []byte("pc2-offline-edit"), 0644)
	statusConflict, err := mgr2.CheckSyncStatus()
	if err != nil {
		t.Fatalf("CheckSyncStatus conflict check failed: %v", err)
	}
	if statusConflict.State != "conflict" {
		t.Fatalf("expected 'conflict', got %q", statusConflict.State)
	}

	if _, err := mgr2.Sync("auto"); !errors.Is(err, ErrSyncConflict) {
		t.Fatalf("expected ErrSyncConflict on auto sync, got %v", err)
	}

	// Resolving conflict with "pull" creates a local pre_sync safety checkpoint and applies rev 2
	if _, err := mgr2.Sync("pull"); err != nil {
		t.Fatalf("Sync pull resolution failed: %v", err)
	}
	if got, _ := os.ReadFile(filepath.Join(m2SV, "Addon.lua")); string(got) != "pc1-rev2" {
		t.Fatalf("expected 'pc1-rev2' after pull conflict resolution, got %q", string(got))
	}

	// 4. Rolling retention pruning (SyncRetentionCount = 2): push rev 3 -> only 2 sync_rev* archives remain
	os.WriteFile(filepath.Join(m1SV, "Addon.lua"), []byte("pc1-rev3"), 0644)
	if _, err := mgr1.Sync("auto"); err != nil {
		t.Fatalf("Sync 1 rev 3 failed: %v", err)
	}
	list, err := mgr1.ListBackups()
	if err != nil {
		t.Fatalf("ListBackups failed: %v", err)
	}
	syncCount := 0
	for _, b := range list {
		if len(b.Filename) >= 8 && b.Filename[:8] == "sync_rev" {
			syncCount++
		}
	}
	if syncCount != 2 {
		t.Fatalf("expected 2 retained sync_rev snapshots after pruning, got %d", syncCount)
	}
}
