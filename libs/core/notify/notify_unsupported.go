//go:build !windows && !linux

package notify

// Send is a no-op on non-Windows platforms.
func Send(title, message string) error {
	return nil
}
