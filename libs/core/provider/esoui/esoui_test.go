package esoui

import (
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

func TestNormalizeVersion(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"1.0.0", "v1.0.0"},
		{"2.1", "v2.1.0"},
		{" 3.0 ", "v3.0.0"},
		{"v1.5.0", "v1.5.0"},
		{"5", "v5.0.0"},
	}

	for _, tt := range tests {
		result := normalizeVersion(tt.input)
		if result != tt.expected {
			t.Errorf("normalizeVersion(%q) = %q; want %q", tt.input, result, tt.expected)
		}
	}
}

func TestCleanVersionString(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"1.0.0", "1"},           // trailing .0.0 stripped
		{"1.0", "1"},             // trailing .0 stripped
		{"1.5.0", "1.5"},         // only trailing .0 stripped
		{"  2.0  ", "2"},         // whitespace + trailing .0
		{"v1.2.3", "1.2.3"},     // v prefix stripped
		{"V1.2.3", "1.2.3"},     // V prefix stripped
		{"Version: 1.5", "1.5"}, // "Version: " prefix stripped
		{"version: 1.5", "1.5"}, // lowercase "version: " prefix stripped
		{"4.0.5.7.7", "4.0.5.7.7"}, // no trailing .0 to strip
		{"16", "16"},             // single segment, no changes
		{"1.0.0.0", "1"},        // all trailing zeros stripped
		{"2.10.0", "2.10"},      // .0 only at end
	}

	for _, tt := range tests {
		result := cleanVersionString(tt.input)
		if result != tt.expected {
			t.Errorf("cleanVersionString(%q) = %q; want %q", tt.input, result, tt.expected)
		}
	}
}

func TestIsNewerVersion(t *testing.T) {
	tests := []struct {
		name      string
		remote    string
		installed string
		expected  bool
	}{
		// Basic semver cases
		{"patch bump", "1.0.1", "1.0.0", true},
		{"patch downgrade", "1.0.0", "1.0.1", false},
		{"identical 3-part", "1.0.0", "1.0.0", false},
		{"minor bump", "2.0", "1.9", true},
		{"v prefix", "v2.1", "v2.0", true},

		// Trailing zero equivalence — the PRIMARY bug
		{"1.0 vs 1.0.0 should be equal", "1.0", "1.0.0", false},
		{"1.0.0 vs 1.0 should be equal", "1.0.0", "1.0", false},
		{"1.0.0.0 vs 1.0 should be equal", "1.0.0.0", "1.0", false},

		// Single-segment versions (e.g. LibPhinixFunctions version "16")
		{"single segment identical", "16", "16", false},
		{"single segment newer", "17", "16", true},
		{"single segment older", "15", "16", false},

		// Multi-part (4+) versions (e.g. Dolgubon's "4.0.5.7.7")
		{"5-part identical", "4.0.5.7.7", "4.0.5.7.7", false},
		{"5-part newer last", "4.0.5.7.8", "4.0.5.7.7", true},
		{"5-part older last", "4.0.5.7.6", "4.0.5.7.7", false},
		{"5-part newer middle", "4.0.6.0.0", "4.0.5.7.7", true},
		{"4-part vs 3-part same", "2.1.3.0", "2.1.3", false},

		// Real-world addons from the issue
		{"AutoInteract 1.8.6 vs 1.8.6", "1.8.6", "1.8.6", false},
		{"Pale Order Tracker 1.0 vs 1.0", "1.0", "1.0", false},
		{"tim99s ColoredLists 8.1 vs 8.1", "8.1", "8.1", false},

		// Real updates (things Minion flags)
		{"real update major", "3.26.0", "2.19.4", true},
		{"real update minor", "2.18.5", "2.18.4", true},
		{"real update patch", "4.6.10", "4.6.9", true},

		// Whitespace and prefix residue
		{"leading whitespace", " 1.5 ", "1.5", false},
		{"Version prefix residue", "Version: 1.5", "1.5", false},
		{"version prefix lower", "version: 2.0", "2.0", false},

		// Edge cases: non-numeric segments should not cause false positives
		{"both non-numeric identical", "abc", "abc", false},
		{"both non-numeric different", "abc", "def", false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := IsNewerVersion(tt.remote, tt.installed)
			if result != tt.expected {
				t.Errorf("IsNewerVersion(%q, %q) = %v; want %v", tt.remote, tt.installed, result, tt.expected)
			}
		})
	}
}

func TestESOUIProvider_GetCategories(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("HOME", tmpDir)
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("AppData", tmpDir)
	t.Setenv("XDG_CONFIG_HOME", tmpDir)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != APICategoryListEndpoint {
			t.Errorf("Unexpected request: %s %s", r.Method, r.URL.Path)
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[{"UICATID":"1","UICATTitle":" Utilities "},{"UICATID":"2","UICATTitle":"Combat"}]`))
	}))
	defer server.Close()

	oldBaseURL := BaseAPIURL
	BaseAPIURL = server.URL
	t.Cleanup(func() { BaseAPIURL = oldBaseURL })

	provider := NewESOUIProvider()
	provider.ClearCache()
	t.Cleanup(provider.ClearCache)
	cats, err := provider.GetCategories(domain.ProviderInfo{})
	if err != nil {
		t.Fatalf("GetCategories failed: %v", err)
	}
	want := []domain.Category{
		{ID: "1", Name: "Utilities"},
		{ID: "2", Name: "Combat"},
	}
	if !reflect.DeepEqual(cats, want) {
		t.Errorf("GetCategories() = %+v; want %+v", cats, want)
	}
}
