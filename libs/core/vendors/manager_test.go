package vendors_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/core/vendors"
	"gitlab.com/bherville/mundus/libs/esovendors"
)

type mockStore struct {
	cfg       store.Config
	activeCtx string
}

func (m *mockStore) GetConfig() (store.Config, error) {
	return m.cfg, nil
}

func (m *mockStore) SaveConfig(c store.Config) error {
	m.cfg = c
	return nil
}

func (m *mockStore) IsServiceEnabled(id privacy.ServiceID) bool {
	return privacy.IsEnabled(m.cfg, id)
}

// Stubs for store.LocalStorer interface
func (m *mockStore) ListInstalled() ([]domain.Addon, error)                                      { return nil, nil }
func (m *mockStore) Install(metadata domain.AddonMetadata, archiveBytes []byte) error            { return nil }
func (m *mockStore) Remove(id string) error                                                      { return nil }
func (m *mockStore) UpdateAddonMetadata(addon domain.Addon) error                                 { return nil }
func (m *mockStore) GetActiveContext() string                                                     { return m.activeCtx }
func (m *mockStore) SetActiveContext(name string) error                                          { return nil }

func TestManager_WeeklyVendors(t *testing.T) {
	tmpDir := t.TempDir()
	cachePath := filepath.Join(tmpDir, "cache.json")

	mockRotations := []esovendors.VendorRotation{
		{
			VendorID:   esovendors.VendorGolden,
			RotationID: "2026-W46",
			StartTime:  time.Now(),
			EndTime:    time.Now().Add(72 * time.Hour),
			Items: []esovendors.VendorItem{
				{
					ID:       "zaan-helm",
					Name:     "Zaan's Helm",
					Category: "Monster Set",
					Prices: []esovendors.Price{
						{Amount: 100000, Currency: esovendors.CurrencyGold},
					},
				},
			},
		},
	}

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(mockRotations)
	}))
	defer ts.Close()

	st := &mockStore{
		cfg: store.Config{
			WeeklyVendorsEnabled: true,
		},
	}

	mgr := vendors.NewManager(st, esovendors.WithBaseURL(ts.URL))
	mgr.SetCachePath(cachePath)

	// 1. Initial fetch -> success
	resp, err := mgr.GetWeeklyVendors(context.Background(), true)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if len(resp.Vendors) != 6 {
		t.Errorf("expected 6 vendors in response, got %d", len(resp.Vendors))
	}

	// 2. Watchlist test
	_, err = mgr.AddWatchItem("Zaan", "")
	if err != nil {
		t.Fatalf("failed to add watch item: %v", err)
	}

	resp, err = mgr.GetWeeklyVendors(context.Background(), false)
	if err != nil {
		t.Fatalf("failed to get vendors with watchlist: %v", err)
	}

	if resp.WatchlistMatchCount != 1 {
		t.Errorf("expected 1 watchlist match for 'Zaan', got %d", resp.WatchlistMatchCount)
	}

	// 3. Privacy opt-out test: when WeeklyVendorsEnabled is false, network request blocked
	st.cfg.WeeklyVendorsEnabled = false
	respOptOut, err := mgr.GetWeeklyVendors(context.Background(), true)
	if err == nil || !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut, got: %v", err)
	}
	// Still returns static vendor metadata and live schedule statuses
	if len(respOptOut.Vendors) != 6 {
		t.Errorf("expected 6 vendor statuses even when opted out, got %d", len(respOptOut.Vendors))
	}

	// 4. Manual ownership test
	st.cfg.WeeklyVendorsEnabled = true
	if err := mgr.ToggleManualItemOwnership("Zaan's Helm", true); err != nil {
		t.Fatalf("failed to toggle manual item ownership: %v", err)
	}

	respOwned, err := mgr.GetWeeklyVendors(context.Background(), false)
	if err != nil {
		t.Fatalf("failed to get vendors: %v", err)
	}
	foundOwned := false
	for _, v := range respOwned.Vendors {
		if v.Rotation != nil {
			for _, item := range v.Rotation.Items {
				if item.Name == "Zaan's Helm" {
					if item.Ownership == nil || item.Ownership.Status != "owned" {
						t.Fatalf("expected Zaan's Helm to be owned, got %+v", item.Ownership)
					}
					foundOwned = true
				}
			}
		}
	}
	if !foundOwned {
		t.Fatalf("expected to find Zaan's Helm in rotations")
	}

	// Toggle unowned
	if err := mgr.ToggleManualItemOwnership("Zaan's Helm", false); err != nil {
		t.Fatalf("failed to untoggle ownership: %v", err)
	}
	respUnowned, _ := mgr.GetWeeklyVendors(context.Background(), false)
	for _, v := range respUnowned.Vendors {
		if v.Rotation != nil {
			for _, item := range v.Rotation.Items {
				if item.Name == "Zaan's Helm" {
					if item.Ownership == nil || item.Ownership.Status != "unowned" {
						t.Fatalf("expected Zaan's Helm to be unowned after toggle, got %+v", item.Ownership)
					}
				}
			}
		}
	}
}

func TestManager_ScriptVendorOwnershipFromActiveContext(t *testing.T) {
	tmpDir := t.TempDir()
	addonsDir := filepath.Join(tmpDir, "live", "AddOns") + string(os.PathSeparator)
	svDir := filepath.Join(tmpDir, "live", "SavedVariables")
	if err := os.MkdirAll(addonsDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}

	advisorLua := `
MundusAdvisor_SavedVars = {
    ["modules"] = {
        ["inventory"] = {
            ["data"] = {
                ["accounts"] = {
                    ["@Player"] = {
                        ["scribing"] = {
                            ["grimoires"] = {
                                ["1"] = { ["name"] = "Ulfsild's Contingency", ["unlocked"] = true },
                            },
                            ["scripts"] = {
                                ["2"] = { ["name"] = "Expedition", ["kind"] = "Affix Script", ["unlocked"] = true },
                            },
                        },
                    },
                },
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(svDir, "MundusAdvisor.lua"), []byte(advisorLua), 0644); err != nil {
		t.Fatal(err)
	}

	mockRotations := []esovendors.VendorRotation{
		{
			VendorID:   esovendors.VendorScript,
			RotationID: "2026-W46",
			StartTime:  time.Now(),
			EndTime:    time.Now().Add(72 * time.Hour),
			Items: []esovendors.VendorItem{
				{
					ID:       "bound-affix-script-expedition",
					Name:     "Bound Affix Script: Expedition",
					Category: "Scribing Script",
					Prices:   []esovendors.Price{{Amount: 4000, Currency: esovendors.CurrencyGold}},
				},
				{
					ID:       "grimoire-ulfsilds-contingency",
					Name:     "Grimoire: Ulfsild's Contingency",
					Category: "Grimoire",
					Prices:   []esovendors.Price{{Amount: 10000, Currency: esovendors.CurrencyGold}},
				},
				{
					ID:       "grimoire-smash",
					Name:     "Grimoire: Smash",
					Category: "Grimoire",
					Prices:   []esovendors.Price{{Amount: 10000, Currency: esovendors.CurrencyGold}},
				},
			},
		},
	}

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(mockRotations)
	}))
	defer ts.Close()

	st := &mockStore{
		activeCtx: "Live",
		cfg: store.Config{
			WeeklyVendorsEnabled: true,
			Contexts: map[string]store.Context{
				"Live": {
					Name:      "Live",
					AddonPath: addonsDir,
				},
			},
		},
	}

	mgr := vendors.NewManager(st, esovendors.WithBaseURL(ts.URL))
	mgr.SetCachePath(filepath.Join(tmpDir, "cache.json"))

	resp, err := mgr.GetWeeklyVendors(context.Background(), true)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	var scriptCard *vendors.VendorCardData
	for i := range resp.Vendors {
		if resp.Vendors[i].Metadata.ID == esovendors.VendorScript {
			scriptCard = &resp.Vendors[i]
			break
		}
	}
	if scriptCard == nil || scriptCard.Rotation == nil {
		t.Fatalf("expected script_vendor rotation in response")
	}

	got := make(map[string]string)
	for _, it := range scriptCard.Rotation.Items {
		if it.Ownership != nil {
			got[it.Name] = it.Ownership.Status
		}
	}

	if got["Bound Affix Script: Expedition"] != "learned" {
		t.Errorf("expected Bound Affix Script: Expedition to be learned, got %q", got["Bound Affix Script: Expedition"])
	}
	if got["Grimoire: Ulfsild's Contingency"] != "learned" {
		t.Errorf("expected Grimoire: Ulfsild's Contingency to be learned, got %q", got["Grimoire: Ulfsild's Contingency"])
	}
	if got["Grimoire: Smash"] != "unowned" {
		t.Errorf("expected Grimoire: Smash to be unowned, got %q", got["Grimoire: Smash"])
	}
}
