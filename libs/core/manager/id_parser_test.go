package manager

import "testing"

func TestParseAddonID(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"12345", "12345"},
		{"mundus:profiler", "mundus:profiler"},
		{"esoui:12345", "esoui:12345"},
		{"esoui%3A12345", "esoui:12345"},
		{"esoui%3a12345", "esoui:12345"},
		{"mundus-profiler", "mundus:mundus-profiler"},
		{"mundus:mundus-profiler", "mundus:mundus-profiler"},
		{"mundus://install/mundus-profiler/", "mundus:mundus-profiler"},
		{"mundus://install/esoui%3A12345/", "esoui:12345"},
		{"https://www.esoui.com/downloads/info2373-CombatMetronome.html", "2373"},
		{"https://www.esoui.com/downloads/info2373-CombatMetronome.html#changelog", "2373"},
		{"http://www.esoui.com/downloads/fileid=456", "456"},
		{"https://esoui.com/downloads/fileid=999&someotherparam", "999"},
		{"invalid-url-with-no-id", ""},
		{"", ""},
	}

	for _, tc := range tests {
		got := ParseAddonID(tc.input)
		if got != tc.expected {
			t.Errorf("ParseAddonID(%q) = %q, want %q", tc.input, got, tc.expected)
		}
	}
}
