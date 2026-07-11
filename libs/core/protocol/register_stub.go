//go:build !windows && !linux

package protocol

func registerPlatform(exePath string) error {
	return ErrUnsupportedPlatform
}

func unregisterPlatform() error {
	return ErrUnsupportedPlatform
}
