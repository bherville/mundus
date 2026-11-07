package social

import (
	"testing"
)

func TestRecoveryKey_FormatAndParse(t *testing.T) {
	handle := "tamriel_mage"
	token := "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789"

	key := FormatRecoveryKey(handle, token)
	if key == "" {
		t.Fatal("expected formatted recovery key, got empty string")
	}

	parsedHandle, parsedToken, err := ParseRecoveryKey(key)
	if err != nil {
		t.Fatalf("failed to parse recovery key: %v", err)
	}

	if parsedHandle != handle {
		t.Errorf("expected handle %q, got %q", handle, parsedHandle)
	}
	if parsedToken != token {
		t.Errorf("expected token %q, got %q", token, parsedToken)
	}
}

func TestRecoveryKey_RawTokenSupport(t *testing.T) {
	rawToken := "11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff"
	handle, token, err := ParseRecoveryKey(rawToken)
	if err != nil {
		t.Fatalf("unexpected error parsing raw hex token: %v", err)
	}
	if token != rawToken {
		t.Errorf("expected token %q, got %q", rawToken, token)
	}
	if handle != "" {
		t.Errorf("expected empty handle for raw token, got %q", handle)
	}
}

func TestRecoveryKey_InvalidInputs(t *testing.T) {
	tests := []struct {
		name  string
		input string
	}{
		{"empty string", ""},
		{"random string", "invalid-key-xyz"},
		{"malformed prefix", "mundus-key-v1:???"},
		{"short token", "abc123"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			_, _, err := ParseRecoveryKey(tc.input)
			if err == nil {
				t.Errorf("expected error for input %q, got nil", tc.input)
			}
		})
	}
}
