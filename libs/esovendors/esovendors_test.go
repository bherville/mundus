package esovendors_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/esovendors"
)

func TestSchedule_WeekendStatus(t *testing.T) {
	weekendVendors := []esovendors.VendorID{
		esovendors.VendorGolden,
		esovendors.VendorGoldenAssistant,
		esovendors.VendorLuxury,
	}

	for _, id := range weekendVendors {
		// Friday 10:00 UTC -> inactive
		fridayMorning := time.Date(2026, 11, 13, 10, 0, 0, 0, time.UTC)
		statusFri := esovendors.StatusAt(id, fridayMorning)
		if statusFri.IsActive {
			t.Errorf("%s: expected inactive on Friday 10:00 UTC", id)
		}
		expectedSatStart := time.Date(2026, 11, 14, 0, 0, 0, 0, time.UTC)
		if !statusFri.NextResetTime.Equal(expectedSatStart) {
			t.Errorf("%s: expected NextResetTime %v on Friday 10:00 UTC, got %v", id, expectedSatStart, statusFri.NextResetTime)
		}

		// Friday 23:59:59 UTC -> still inactive (1s before arrival)
		fridayJustBefore := time.Date(2026, 11, 13, 23, 59, 59, 0, time.UTC)
		statusFriEnd := esovendors.StatusAt(id, fridayJustBefore)
		if statusFriEnd.IsActive {
			t.Errorf("%s: expected inactive on Friday 23:59:59 UTC", id)
		}
		if statusFriEnd.Remaining != time.Second {
			t.Errorf("%s: expected 1s remaining until arrival, got %v", id, statusFriEnd.Remaining)
		}

		// Saturday 00:00:00 UTC -> active (60h cycle)
		saturdayStart := time.Date(2026, 11, 14, 0, 0, 0, 0, time.UTC)
		statusSat := esovendors.StatusAt(id, saturdayStart)
		if !statusSat.IsActive {
			t.Errorf("%s: expected active at Saturday 00:00:00 UTC", id)
		}
		if statusSat.Remaining != 60*time.Hour {
			t.Errorf("%s: expected 60h remaining at Saturday 00:00:00 UTC, got %v", id, statusSat.Remaining)
		}
		expectedMonEnd := time.Date(2026, 11, 16, 12, 0, 0, 0, time.UTC)
		if !statusSat.CurrentCycleEnd.Equal(expectedMonEnd) {
			t.Errorf("%s: expected CurrentCycleEnd %v, got %v", id, expectedMonEnd, statusSat.CurrentCycleEnd)
		}

		// Monday 11:59:59 UTC -> still active (1s before departure)
		mondayJustBefore := time.Date(2026, 11, 16, 11, 59, 59, 0, time.UTC)
		statusMonActive := esovendors.StatusAt(id, mondayJustBefore)
		if !statusMonActive.IsActive {
			t.Errorf("%s: expected active at Monday 11:59:59 UTC", id)
		}
		if statusMonActive.Remaining != time.Second {
			t.Errorf("%s: expected 1s remaining at Monday 11:59:59 UTC, got %v", id, statusMonActive.Remaining)
		}

		// Monday 12:00:00 UTC -> departed (inactive, 4d 12h until Saturday 00:00 UTC)
		mondayNoon := time.Date(2026, 11, 16, 12, 0, 0, 0, time.UTC)
		statusMonDeparted := esovendors.StatusAt(id, mondayNoon)
		if statusMonDeparted.IsActive {
			t.Errorf("%s: expected inactive at Monday 12:00:00 UTC", id)
		}
		if statusMonDeparted.NextResetTime.Weekday() != time.Saturday {
			t.Errorf("%s: expected next reset to be Saturday, got %v", id, statusMonDeparted.NextResetTime.Weekday())
		}
		if statusMonDeparted.Remaining != 108*time.Hour {
			t.Errorf("%s: expected 108h (4d 12h) remaining at Monday 12:00:00 UTC, got %v", id, statusMonDeparted.Remaining)
		}
	}
}

func TestMetadata_LuxuryFurnisherAndBaseline(t *testing.T) {
	meta := esovendors.GetMetadata(esovendors.VendorLuxury)
	if !strings.Contains(meta.Location, "Hollow City") || !strings.Contains(meta.Location, "Belkarth Festival Grounds") {
		t.Errorf("expected Luxury Furnisher location to include Hollow City and Belkarth Festival Grounds, got %q", meta.Location)
	}
	if !strings.Contains(meta.Zone, "Coldharbour") || !strings.Contains(meta.Zone, "Craglorn") {
		t.Errorf("expected Luxury Furnisher zone to include Coldharbour and Craglorn, got %q", meta.Zone)
	}

	for _, rot := range esovendors.GetBaselineRotations() {
		if rot.VendorID == esovendors.VendorGolden || rot.VendorID == esovendors.VendorGoldenAssistant || rot.VendorID == esovendors.VendorLuxury {
			if rot.StartTime.UTC().Weekday() != time.Saturday || rot.StartTime.UTC().Hour() != 0 {
				t.Errorf("%s baseline start_time expected Saturday 00:00 UTC, got %v", rot.VendorID, rot.StartTime)
			}
			if rot.EndTime.UTC().Weekday() != time.Monday || rot.EndTime.UTC().Hour() != 12 {
				t.Errorf("%s baseline end_time expected Monday 12:00 UTC, got %v", rot.VendorID, rot.EndTime)
			}
			if rot.EndTime.Sub(rot.StartTime) != 60*time.Hour {
				t.Errorf("%s baseline duration expected 60h, got %v", rot.VendorID, rot.EndTime.Sub(rot.StartTime))
			}
		}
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
