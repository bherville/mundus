package share

import (
	"bytes"
	"compress/gzip"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

func TestBuildAndParseAddonURI(t *testing.T) {
	tests := []struct {
		name       string
		id         string
		wantURI    string
		wantErr    bool
		parsedID   string
	}{
		{
			name:     "simple ESOUI numeric ID",
			id:       "123",
			wantURI:  "mundus://install/123",
			parsedID: "123",
		},
		{
			name:     "provider prefixed ID",
			id:       "mundus:profiler",
			wantURI:  "mundus://install/mundus:profiler",
			parsedID: "mundus:profiler",
		},
		{
			name:     "mundus slug normalized",
			id:       "mundus-reporter",
			wantURI:  "mundus://install/mundus:mundus-reporter",
			parsedID: "mundus:mundus-reporter",
		},
		{
			name:     "esoui URL input",
			id:       "https://www.esoui.com/downloads/info477-LibAddonMenu-2.0.html",
			wantURI:  "mundus://install/477",
			parsedID: "477",
		},
		{
			name:    "empty ID",
			id:      "",
			wantErr: true,
		},
		{
			name:    "invalid characters",
			id:      "???invalid&&&",
			wantErr: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			uri, err := BuildAddonURI(tt.id)
			if (err != nil) != tt.wantErr {
				t.Fatalf("BuildAddonURI() error = %v, wantErr %v", err, tt.wantErr)
			}
			if tt.wantErr {
				return
			}
			if uri != tt.wantURI {
				t.Errorf("BuildAddonURI() = %v, want %v", uri, tt.wantURI)
			}

			payload, err := Parse(uri)
			if err != nil {
				t.Fatalf("Parse() failed: %v", err)
			}
			if payload.Kind != KindSingleAddon {
				t.Errorf("Parse() Kind = %v, want %v", payload.Kind, KindSingleAddon)
			}
			if payload.AddonID != tt.parsedID {
				t.Errorf("Parse() AddonID = %v, want %v", payload.AddonID, tt.parsedID)
			}
		})
	}
}

func TestBuildAndParseAddonWebLink(t *testing.T) {
	link, err := BuildAddonWebLink("https://apps.bherville.com/mundus/s", "esoui:477")
	if err != nil {
		t.Fatalf("BuildAddonWebLink() failed: %v", err)
	}
	expected := "https://apps.bherville.com/mundus/s/a/esoui:477"
	if link != expected {
		t.Errorf("BuildAddonWebLink() = %v, want %v", link, expected)
	}

	payload, err := Parse(link)
	if err != nil {
		t.Fatalf("Parse() failed: %v", err)
	}
	if payload.Kind != KindSingleAddon || payload.AddonID != "esoui:477" {
		t.Errorf("Parse() = %+v, want SingleAddon with esoui:477", payload)
	}
}

func TestBuildAndParseListURI(t *testing.T) {
	t.Run("short list uses ids query", func(t *testing.T) {
		ids := []string{"123", "mundus:profiler", "esoui:477"}
		uri, err := BuildListURI(ids)
		if err != nil {
			t.Fatalf("BuildListURI() error: %v", err)
		}

		if !strings.Contains(uri, "ids=") {
			t.Errorf("expected ids= parameter in short list URI, got %s", uri)
		}

		payload, err := Parse(uri)
		if err != nil {
			t.Fatalf("Parse() failed: %v", err)
		}
		if payload.Kind != KindAddonList {
			t.Fatalf("expected KindAddonList, got %v", payload.Kind)
		}
		if len(payload.AddonIDs) != 3 {
			t.Fatalf("expected 3 addon IDs, got %v", payload.AddonIDs)
		}
		if payload.AddonIDs[0] != "123" || payload.AddonIDs[1] != "mundus:profiler" || payload.AddonIDs[2] != "esoui:477" {
			t.Errorf("unexpected IDs: %v", payload.AddonIDs)
		}
	})

	t.Run("long list uses compressed data query", func(t *testing.T) {
		var ids []string
		for i := 1; i <= 60; i++ {
			ids = append(ids, fmt.Sprintf("%d", 1000+i))
		}

		uri, err := BuildListURI(ids)
		if err != nil {
			t.Fatalf("BuildListURI() error: %v", err)
		}

		if !strings.Contains(uri, "data=") {
			t.Errorf("expected data= parameter in long list URI, got %s", uri)
		}

		payload, err := Parse(uri)
		if err != nil {
			t.Fatalf("Parse() failed: %v", err)
		}
		if payload.Kind != KindAddonList {
			t.Fatalf("expected KindAddonList, got %v", payload.Kind)
		}
		if len(payload.AddonIDs) != 60 {
			t.Fatalf("expected 60 addon IDs, got %d", len(payload.AddonIDs))
		}
	})

	t.Run("web link uses query string", func(t *testing.T) {
		ids := []string{"100", "200", "mundus:addon"}
		webLink, err := BuildListWebLink("https://apps.bherville.com/mundus/s", ids)
		if err != nil {
			t.Fatalf("BuildListWebLink() error: %v", err)
		}

		if !strings.Contains(webLink, "/s/l?") {
			t.Errorf("expected /s/l? query string in web link, got %s", webLink)
		}

		payload, err := Parse(webLink)
		if err != nil {
			t.Fatalf("Parse() failed: %v", err)
		}
		if payload.Kind != KindAddonList || len(payload.AddonIDs) != 3 {
			t.Fatalf("unexpected payload: %+v", payload)
		}
	})

	t.Run("web link supports legacy fragment hash", func(t *testing.T) {
		legacyLink := "https://apps.bherville.com/mundus/s/l#v=1&ids=100,200,mundus:addon"
		payload, err := Parse(legacyLink)
		if err != nil {
			t.Fatalf("Parse() failed for legacy link: %v", err)
		}
		if payload.Kind != KindAddonList || len(payload.AddonIDs) != 3 {
			t.Fatalf("unexpected payload: %+v", payload)
		}
	})
}

func TestFilterShareableAddons(t *testing.T) {
	addons := []domain.Addon{
		{Metadata: domain.AddonMetadata{ID: "123", Name: "Managed ESOUI"}},
		{Metadata: domain.AddonMetadata{ID: "mundus:test", Name: "Managed Mundus"}},
		{Metadata: domain.AddonMetadata{ID: "", Name: "Unmanaged"}},
		{Metadata: domain.AddonMetadata{ID: "invalid???", Name: "Corrupted ID"}},
		{Metadata: domain.AddonMetadata{ID: "123", Name: "Duplicate"}},
	}

	ids, skipped := FilterShareableAddons(addons)
	if skipped != 2 {
		t.Errorf("FilterShareableAddons() skipped = %d, want 2", skipped)
	}
	if len(ids) != 2 {
		t.Fatalf("FilterShareableAddons() ids count = %d, want 2", len(ids))
	}
	if ids[0] != "123" || ids[1] != "mundus:test" {
		t.Errorf("FilterShareableAddons() ids = %v, want [123, mundus:test]", ids)
	}
}

func TestMaxAddonIDsExceeded(t *testing.T) {
	var ids []string
	for i := 1; i <= MaxAddonIDs+10; i++ {
		ids = append(ids, fmt.Sprintf("%d", i))
	}

	_, err := BuildListURI(ids)
	if err == nil {
		t.Fatalf("expected error for exceeding MaxAddonIDs, got nil")
	}
}

func TestParseDoubleURLEncoded(t *testing.T) {
	raw := "mundus%3A%2F%2Finstall%2Fesoui%253A123"
	payload, err := Parse(raw)
	if err != nil {
		t.Fatalf("Parse() failed on double-encoded URI: %v", err)
	}
	if payload.Kind != KindSingleAddon || payload.AddonID != "esoui:123" {
		t.Errorf("unexpected payload: %+v", payload)
	}
}

func TestDecompressOversizedPayloadProtection(t *testing.T) {
	// Craft an oversized decompressed payload (zip bomb style)
	hugeData := make([]string, 10000)
	for i := range hugeData {
		hugeData[i] = "12345678901234567890"
	}
	b, _ := json.Marshal(hugeData)
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	_, _ = gz.Write(b)
	_ = gz.Close()

	encoded := base64.RawURLEncoding.EncodeToString(buf.Bytes())
	uri := "mundus://import?v=1&data=" + encoded

	_, err := Parse(uri)
	if err == nil {
		t.Fatalf("expected error for oversized payload, got nil")
	}
}

