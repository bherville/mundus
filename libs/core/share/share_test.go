package share

import (
	"bytes"
	"compress/gzip"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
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
	link, err := BuildAddonWebLinkDirect("https://apps.bherville.com/mundus/s", "esoui:477")
	if err != nil {
		t.Fatalf("BuildAddonWebLinkDirect() failed: %v", err)
	}
	expected := "https://apps.bherville.com/mundus/s/a/esoui:477"
	if link != expected {
		t.Errorf("BuildAddonWebLinkDirect() = %v, want %v", link, expected)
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
		webLink, err := BuildListWebLinkDirect("https://apps.bherville.com/mundus/s", ids)
		if err != nil {
			t.Fatalf("BuildListWebLinkDirect() error: %v", err)
		}

		if !strings.Contains(webLink, "/s/l?") && !strings.Contains(webLink, "/l?") {
			t.Errorf("expected /l? query string in web link, got %s", webLink)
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

func TestShortenServiceSuccess(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Mundus-Client") != "mundus-desktop" {
			t.Errorf("expected X-Mundus-Client header")
		}

		var req ShortenRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}

		slug := "k9F2a"
		if req.Type == "addon" {
			slug = "a1B2c"
		}

		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(ShortenResponse{
			ShortURL: "https://apps.bherville.com/s/" + slug,
			Slug:     slug,
			Type:     req.Type,
			Count:    len(req.IDs),
		})
	}))
	defer server.Close()

	os.Setenv("MUNDUS_SHORTEN_ENDPOINT", server.URL)
	defer os.Unsetenv("MUNDUS_SHORTEN_ENDPOINT")

	// Test ShortenList
	shortListURL, err := ShortenList([]string{"4756", "1234"})
	if err != nil {
		t.Fatalf("ShortenList() failed: %v", err)
	}
	if shortListURL != "https://apps.bherville.com/s/k9F2a" {
		t.Errorf("unexpected shortListURL: %s", shortListURL)
	}

	// Test BuildListWebLink with shortener enabled
	webLink, err := BuildListWebLink("", []string{"4756", "1234"})
	if err != nil {
		t.Fatalf("BuildListWebLink() failed: %v", err)
	}
	if webLink != "https://apps.bherville.com/s/k9F2a" {
		t.Errorf("BuildListWebLink() did not return short URL: %s", webLink)
	}

	// Test ShortenAddon
	shortAddonURL, err := ShortenAddon("4756")
	if err != nil {
		t.Fatalf("ShortenAddon() failed: %v", err)
	}
	if shortAddonURL != "https://apps.bherville.com/s/a1B2c" {
		t.Errorf("unexpected shortAddonURL: %s", shortAddonURL)
	}

	// Test BuildAddonWebLink with shortener enabled
	addonWebLink, err := BuildAddonWebLink("", "4756")
	if err != nil {
		t.Fatalf("BuildAddonWebLink() failed: %v", err)
	}
	if addonWebLink != "https://apps.bherville.com/s/a1B2c" {
		t.Errorf("BuildAddonWebLink() did not return short URL: %s", addonWebLink)
	}
}

func TestShortenServiceFallback(t *testing.T) {
	// Point to non-existent endpoint to simulate network failure
	os.Setenv("MUNDUS_SHORTEN_ENDPOINT", "http://127.0.0.1:59999/error")
	defer os.Unsetenv("MUNDUS_SHORTEN_ENDPOINT")

	// BuildListWebLink should gracefully fall back to direct query string
	link, err := BuildListWebLink("", []string{"4756", "1234"})
	if err != nil {
		t.Fatalf("BuildListWebLink() failed on fallback: %v", err)
	}
	if !strings.Contains(link, "/l?") || !strings.Contains(link, "ids=4756%2C1234") {
		t.Errorf("BuildListWebLink() did not fall back to direct link: %s", link)
	}

	// BuildAddonWebLink should gracefully fall back to direct /a/<id>
	addonLink, err := BuildAddonWebLink("", "4756")
	if err != nil {
		t.Fatalf("BuildAddonWebLink() failed on fallback: %v", err)
	}
	if addonLink != "https://apps.bherville.com/mundus/s/a/4756" {
		t.Errorf("BuildAddonWebLink() did not fall back to direct link: %s", addonLink)
	}
}

func TestResolveShortLinkAndParse(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if strings.HasSuffix(r.URL.Path, "/k9F2a") {
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"type": "list",
				"ids":  []string{"4756", "1234", "mundus:profiler"},
			})
			return
		}
		if strings.HasSuffix(r.URL.Path, "/a1B2c") {
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"type": "addon",
				"id":   "esoui:4756",
			})
			return
		}
		http.Error(w, `{"error":"not found"}`, http.StatusNotFound)
	}))
	defer server.Close()

	os.Setenv("MUNDUS_SHARE_URL", server.URL)
	defer os.Unsetenv("MUNDUS_SHARE_URL")

	// Test parsing /s/:slug
	payload, err := Parse("https://apps.bherville.com/s/k9F2a")
	if err != nil {
		t.Fatalf("Parse(/s/k9F2a) failed: %v", err)
	}
	if payload.Kind != KindAddonList || len(payload.AddonIDs) != 3 {
		t.Errorf("unexpected payload from /s/k9F2a: %+v", payload)
	}

	// Test parsing /mundus/s/x/:slug
	payload, err = Parse("https://apps.bherville.com/mundus/s/x/a1B2c")
	if err != nil {
		t.Fatalf("Parse(/mundus/s/x/a1B2c) failed: %v", err)
	}
	if payload.Kind != KindSingleAddon || payload.AddonID != "esoui:4756" {
		t.Errorf("unexpected payload from /mundus/s/x/a1B2c: %+v", payload)
	}

	// Test 404 not found
	_, err = Parse("https://apps.bherville.com/s/unknownSlug")
	if err == nil {
		t.Fatalf("expected error for non-existent slug, got nil")
	}

	// Test stateless single addon slug /s/a_477
	payload, err = Parse("https://apps.bherville.com/s/a_477")
	if err != nil {
		t.Fatalf("Parse(/s/a_477) failed: %v", err)
	}
	if payload.Kind != KindSingleAddon || payload.AddonID != "477" {
		t.Errorf("unexpected payload from /s/a_477: %+v", payload)
	}

	// Test stateless list slug
	encodedList, err := compressIDs([]string{"1089", "1091", "111"})
	if err != nil {
		t.Fatalf("compressIDs failed: %v", err)
	}
	payload, err = Parse("https://apps.bherville.com/s/l_" + encodedList)
	if err != nil {
		t.Fatalf("Parse(/s/l_...) failed: %v", err)
	}
	if payload.Kind != KindAddonList || len(payload.AddonIDs) != 3 {
		t.Errorf("unexpected payload from /s/l_...: %+v", payload)
	}
}

func TestParseBrowserNormalizedURIs(t *testing.T) {
	tests := []struct {
		name     string
		input    string
		wantKind Kind
		wantLen  int
	}{
		{
			name:     "mundus://import/?ids=...",
			input:    "mundus://import/?ids=1089,1091,111",
			wantKind: KindAddonList,
			wantLen:  3,
		},
		{
			name:     "mundus://list/?ids=...",
			input:    "mundus://list/?ids=1089,1091",
			wantKind: KindAddonList,
			wantLen:  2,
		},
		{
			name:     "mundus://import/?ids=... with trailing slash",
			input:    "mundus://import/?ids=1089,1091,111/",
			wantKind: KindAddonList,
			wantLen:  3,
		},
		{
			name:     "mundus://import?ids=...",
			input:    "mundus://import?ids=1089,1091,111",
			wantKind: KindAddonList,
			wantLen:  3,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			payload, err := Parse(tt.input)
			if err != nil {
				t.Fatalf("Parse(%q) returned error: %v", tt.input, err)
			}
			if payload.Kind != tt.wantKind {
				t.Errorf("Parse(%q) Kind = %v, want %v", tt.input, payload.Kind, tt.wantKind)
			}
			if len(payload.AddonIDs) != tt.wantLen {
				t.Errorf("Parse(%q) AddonIDs len = %d, want %d", tt.input, len(payload.AddonIDs), tt.wantLen)
			}
		})
	}
}

