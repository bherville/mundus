package manager

import "errors"

// Common errors
var (
	ErrAddonNotFound    = errors.New("addon not found")
	ErrAlreadyInstalled = errors.New("addon already installed")
	ErrInstallFailed    = errors.New("failed to install addon")
	ErrRemoveFailed     = errors.New("failed to remove addon")
	ErrInvalidAddonPath = errors.New("invalid addon path")
)
