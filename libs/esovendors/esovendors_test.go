package esovendors_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/esovendors"
)

func TestSchedule_WeekendStatus(t *testing.T) {
	// Friday 10:00 UTC -> Golden Vendor active
	fridayActive := time.Date(2026, 11, 13, 10, 0, 0, 0, time.UTC)
	status := esovendors.StatusAt(esovendors.VendorGolden, fridayActive)

	if !status.IsActive {
		t.Errorf("expected Golden Vendor to be active on Friday 10:00 UTC")
	}
	if status.Remaining <= 0 {
		t.Errorf("expected positive remaining duration, got %v", status.Remaining)
	}

	// Monday 15:00 UTC -> Golden Vendor departed (inactive)
	mondayDeparted := time.Date(2026, 11, 16, 15, 0, 0, 0, time.UTC)
	statusInactive := esovendors.StatusAt(esovendors.VendorGolden, mondayDeparted)
	if statusInactive.IsActive {
		t.Errorf("expected Golden Vendor to be inactive on Monday 15:00 UTC")
	}
	if statusInactive.NextResetTime.Weekday() != time.Friday {
		t.Errorf("expected next reset to be Friday, got %v", statusInactive.NextResetTime.Weekday())
	}
}

func TestSchedule_TuesdayStatus(t *testing.T) {
	// Tuesday 09:00 UTC -> About to reset in 1 hour
	tuesdayBeforeReset := time.Date(2026, 11, 17, 9, 0, 0, 0, time.UTC)
	status := esovendors.StatusAt(esovendors.VendorFilerOol, tuesdayBeforeReset)

	if !status.IsActive {
		t.Errorf("expected Filer Ool to always be active")
	}
	if status.Remaining != time.Hour {
		t.Errorf("expected remaining duration to be 1h, got %v", status.Remaining)
	}
}

func TestClient_FetchCurrent(t *testing.T) {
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
						{Amount: 200000, Currency: esovendors.CurrencyAlliancePoints},
					},
				},
			},
		},
	}

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/current.json" {
			_ = json.NewEncoder(w).Encode(mockRotations)
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer ts.Close()

	client := esovendors.NewClient(
		esovendors.WithBaseURL(ts.URL),
		esovendors.WithHTTPClient(ts.Client()),
	)

	rotations, err := client.GetCurrentRotations(context.Background())
	if err != nil {
		t.Fatalf("unexpected error fetching rotations: %v", err)
	}

	if len(rotations) != 1 || rotations[0].Items[0].Name != "Zaan's Helm" {
		t.Fatalf("unexpected rotations payload: %+v", rotations)
	}

	// Filter test
	matches := esovendors.FilterItems(rotations, esovendors.FilterOptions{
		Query: "zaan",
	})
	if len(matches) != 1 {
		t.Errorf("expected 1 match for query 'zaan', got %d", len(matches))
	}
}

func TestGetMetadata_GoldenAssistant(t *testing.T) {
	meta := esovendors.GetMetadata(esovendors.VendorGoldenAssistant)
	if meta.ID != esovendors.VendorGoldenAssistant {
		t.Fatalf("expected ID %q, got %q", esovendors.VendorGoldenAssistant, meta.ID)
	}
	if meta.Name != "Dalvin Lindres" {
		t.Errorf("expected Name 'Dalvin Lindres', got %q", meta.Name)
	}
	if meta.Title != "The Golden's Assistant" {
		t.Errorf("expected Title \"The Golden's Assistant\", got %q", meta.Title)
	}
	if meta.Schedule != esovendors.ScheduleWeekend {
		t.Errorf("expected ScheduleWeekend, got %q", meta.Schedule)
	}

	all := esovendors.AllMetadata()
	if len(all) != 6 {
		t.Fatalf("expected 6 vendors in AllMetadata, got %d", len(all))
	}

	baseline := esovendors.GetBaselineRotations()
	found := false
	for _, rot := range baseline {
		if rot.VendorID == esovendors.VendorGoldenAssistant && len(rot.Items) > 0 {
			found = true
			break
		}
	}
	if !found {
		t.Errorf("expected VendorGoldenAssistant rotation with items in GetBaselineRotations")
	}

	// Verify weekend schedule status calculation for Golden's Assistant
	saturday := time.Date(2026, 4, 18, 15, 0, 0, 0, time.UTC)
	status := esovendors.StatusAt(esovendors.VendorGoldenAssistant, saturday)
	if !status.IsActive {
		t.Errorf("expected Golden's Assistant to be active on Saturday")
	}
}
