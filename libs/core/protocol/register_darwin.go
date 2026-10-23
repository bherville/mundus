//go:build darwin

package protocol

// registerPlatform on macOS is handled declaratively via CFBundleURLTypes
// in the application's Info.plist bundle, so runtime registration is a no-op.
func registerPlatform(exePath string) error {
	return nil
}

func unregisterPlatform() error {
	return nil
}

