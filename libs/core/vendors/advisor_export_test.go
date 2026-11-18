package vendors_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/core/vendors"
	"gitlab.com/bherville/mundus/libs/esovendors"
)

func TestRenderAdvisorOverrideLua(t *testing.T) {
	ts := time.Date(2026, 11, 15, 12, 0, 0, 0, time.UTC)
	resp := &vendors.WeeklyVendorsResponse{
		Vendors: []vendors.VendorCardData{
			{
				Rotation: &vendors.VendorViewRotation{
					VendorID:   esovendors.VendorGolden,
					RotationID: "2026-W46",
					StartTime:  ts,
					EndTime:    ts.Add(48 * time.Hour),
					UpdatedAt:  ts,
					Items: []vendors.VendorViewItem{
						{
							VendorItem: esovendors.VendorItem{
								ID:               "zaan-helm",
								Name:             `Zaan's "Molten" Helm`,
								Category:         "Monster Set",
								SetName:          "Zaan",
								WeightOrSlot:     "Head",
								BindType:         "Bind on Pickup",
								Quality:          "Legendary",
								Prices:           []esovendors.Price{{Amount: 100000, Currency: esovendors.CurrencyGold}},
								IsNewToVendor:    true,
								IsNewInEso:       false,
								TotalAppearances: 3,
								LastSeenAt:       "2026-W20",
							},
						},
					},
				},
			},
		},
	}

	lua := vendors.RenderAdvisorOverrideLua(resp, ts)
	requiredSnippets := []string{
		`RegisterDataSource("mundus_local"`,
		`source = "mundus_app"`,
		`vendorId = "golden_vendor"`,
		`rotationId = "2026-W46"`,
		`name = "Zaan's \"Molten\" Helm"`,
		`setName = "Zaan"`,
		`isNewToVendor = true`,
		`{ amount = 100000, currency = "gold" }`,
	}
	for _, snippet := range requiredSnippets {
		if !strings.Contains(lua, snippet) {
			t.Fatalf("expected rendered Lua to contain %q, got:\n%s", snippet, lua)
		}
	}
}

func TestManager_ExportAdvisorData(t *testing.T) {
	tmpDir := t.TempDir()
	addonsDir := filepath.Join(tmpDir, "AddOns")
	modDir := filepath.Join(addonsDir, "MundusAdvisor", "modules", "weekly-reset")
	if err := os.MkdirAll(modDir, 0755); err != nil {
		t.Fatal(err)
	}

	mockRotations := []esovendors.VendorRotation{
		{
			VendorID:   esovendors.VendorLuxury,
			RotationID: "2026-W46",
			StartTime:  time.Now().UTC(),
			EndTime:    time.Now().UTC().Add(48 * time.Hour),
			UpdatedAt:  time.Now().UTC(),
			Items: []esovendors.VendorItem{
				{
					ID:       "lux-chair",
					Name:     "Ayleid Bench",
					Category: "Furnishing",
					Prices:   []esovendors.Price{{Amount: 25000, Currency: esovendors.CurrencyGold}},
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
			AdvisorDataExport:    true,
			AddonPath:            addonsDir,
		},
	}

	mgr := vendors.NewManager(st, esovendors.WithBaseURL(ts.URL))
	mgr.SetCachePath(filepath.Join(tmpDir, "cache.json"))

	// 1. Export writes WeeklyResetOverride.lua cleanly
	outPath, err := mgr.ExportAdvisorData(context.Background(), "", true)
	if err != nil {
		t.Fatalf("expected export to succeed, got %v", err)
	}
	expectedPath := filepath.Join(modDir, "Data", "WeeklyResetOverride.lua")
	if outPath != expectedPath {
		t.Fatalf("expected output path %q, got %q", expectedPath, outPath)
	}
	data, err := os.ReadFile(outPath)
	if err != nil || !strings.Contains(string(data), `"Ayleid Bench"`) {
		t.Fatalf("expected written override Lua containing Ayleid Bench, got err=%v", err)
	}

	// 2. Disabled AdvisorDataExport returns ErrAdvisorExportDisabled
	st.cfg.AdvisorDataExport = false
	_, err = mgr.ExportAdvisorData(context.Background(), "", false)
	if !errors.Is(err, vendors.ErrAdvisorExportDisabled) {
		t.Fatalf("expected ErrAdvisorExportDisabled, got %v", err)
	}

	// 3. Missing module directory returns ErrAdvisorNotInstalled
	st.cfg.AdvisorDataExport = true
	_, err = mgr.ExportAdvisorData(context.Background(), filepath.Join(tmpDir, "OtherAddOns"), false)
	if !errors.Is(err, vendors.ErrAdvisorNotInstalled) {
		t.Fatalf("expected ErrAdvisorNotInstalled, got %v", err)
	}

	// 4. GetWeeklyVendors auto-syncs override file when enabled & installed
	_ = os.Remove(expectedPath)
	if _, err := mgr.GetWeeklyVendors(context.Background(), true); err != nil {
		t.Fatalf("GetWeeklyVendors failed: %v", err)
	}
	if _, err := os.Stat(expectedPath); err != nil {
		t.Fatalf("expected GetWeeklyVendors to auto-sync %s, got stat err: %v", expectedPath, err)
	}
}
