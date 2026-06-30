//go:build linux

package notify

import (
	"os/exec"
)

// Send displays a Linux desktop notification using notify-send.
func Send(title, message string) error {
	cmd := exec.Command("notify-send", title, message)
	return cmd.Run()
}
