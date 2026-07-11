package protocol

import (
	"errors"
	"os"
)

// Scheme is the custom protocol scheme managed by Mundus.
const Scheme = "mundus"

var (
	// ErrUnsupportedPlatform is returned when running on an OS without protocol registration support.
	ErrUnsupportedPlatform = errors.New("unsupported platform")
)

// Register registers the custom protocol scheme ("mundus://") in the OS.
// If exePath is empty, the current executable path (os.Executable()) is used.
func Register(exePath string) error {
	if exePath == "" {
		var err error
		exePath, err = os.Executable()
		if err != nil {
			return err
		}
	}
	return registerPlatform(exePath)
}

// Unregister removes the custom protocol scheme registration from the OS.
func Unregister() error {
	return unregisterPlatform()
}
