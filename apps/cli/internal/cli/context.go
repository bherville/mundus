package cli

import (
	"fmt"

	"github.com/spf13/viper"

	"github.com/mundus-app/mundus/libs/core/backup"
	"github.com/mundus-app/mundus/libs/core/manager"
	"github.com/mundus-app/mundus/libs/core/profile"
	"github.com/mundus-app/mundus/libs/core/provider/esoui"
	"github.com/mundus-app/mundus/libs/core/store"
)

// Context holds the backend dependencies for CLI commands
type Context struct {
	AddonManager   *manager.AddonManager
	BackupManager  *backup.Manager
	ProfileManager *profile.Manager
	Store          store.LocalStorer
}

// InitContext initializes and returns a CLI context with all managers ready.
func InitContext() (*Context, error) {
	localStorage, err := store.NewLocalStore()
	if err != nil {
		return nil, fmt.Errorf("failed to initialize local store: %w", err)
	}

	ctxName := viper.GetString("context")
	if ctxName != "" {
		if err := localStorage.SetActiveContext(ctxName); err != nil {
			return nil, fmt.Errorf("failed to set active context: %w", err)
		}
	}

	provider := esoui.NewESOUIProvider()
	addonm := manager.New(provider, localStorage)
	backupm := backup.NewManager(localStorage)
	profilem := profile.NewManager(localStorage)

	return &Context{
		AddonManager:   addonm,
		BackupManager:  backupm,
		ProfileManager: profilem,
		Store:          localStorage,
	}, nil
}
