package version

import "testing"

func TestIsNewer(t *testing.T) {
	tests := []struct {
		remote    string
		installed string
		want      bool
	}{
		{"0.0.2", "0.0.1", true},
		{"0.1.0", "0.0.1", true},
		{"v0.2.0", "0.1.0", true},
		{"0.0.1", "0.0.1", false},
		{"v0.1.0", "0.1.0", false},
		{"0.1", "0.1.0", false},
		{"0.0.1", "0.1.0", false},
		{"0.1.0-beta.2", "0.1.0-beta.1", true},
		{"0.1.0", "0.1.0-beta.1", true},
		{"1.0.0.2", "1.0.0.1", true},
	}

	for _, tc := range tests {
		if got := IsNewer(tc.remote, tc.installed); got != tc.want {
			t.Errorf("IsNewer(%q, %q) = %v; want %v", tc.remote, tc.installed, got, tc.want)
		}
	}
}
