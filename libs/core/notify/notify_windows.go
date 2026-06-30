//go:build windows

package notify

import (
	"git.sr.ht/~jackmordaunt/go-toast/v2"
)

// Send displays a Windows Toast Notification.
func Send(title, message string) error {
	notification := toast.Notification{
		AppID:   "Mundus",
		Title:   title,
		Message: message,
	}
	return notification.Push()
}
