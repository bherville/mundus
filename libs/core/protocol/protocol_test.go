package protocol

import (
	"testing"
)

func TestRegisterAndUnregister(t *testing.T) {
	err := Register("dummy-path")
	if err != nil && err != ErrUnsupportedPlatform {
		t.Fatalf("Register failed: %v", err)
	}

	if err == nil {
		err = Unregister()
		if err != nil {
			t.Fatalf("Unregister failed: %v", err)
		}
	}
}
