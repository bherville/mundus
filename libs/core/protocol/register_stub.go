//go:build !windows && !linux && !darwin

package protocol

func registerPlatform(exePath string) error {
	return ErrUnsupportedPlatform
}

func unregisterPlatform() error {
	return ErrUnsupportedPlatform
}
