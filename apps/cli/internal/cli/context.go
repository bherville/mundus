package cli

import (
	"fmt"
	"net/http"

	"github.com/spf13/viper"

	"gitlab.com/bherville/mundus/libs/core/backup"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/provider/esoui"
	"gitlab.com/bherville/mundus/libs/core/social"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// Context holds the backend dependencies for CLI commands
type Context struct {
	AddonManager   *manager.AddonManager
	BackupManager  *backup.Manager
	ProfileManager *profile.Manager
	Store          store.LocalStorer
	SocialClient   *social.Client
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

	cfg, _ := localStorage.GetConfig()
	socialc := social.NewClient(cfg.SocialToken)
	socialc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, localStorage, privacy.ServiceSocialSharing))
	socialc.SetOnUnauthorized(func() {
		if c, err := localStorage.GetConfig(); err == nil {
			c.SocialToken = ""
			c.SocialHandle = ""
			c.SocialDisplayName = ""
			c.SocialEmail = ""
			_ = localStorage.SaveConfig(c)
		}
	})

	return &Context{
		AddonManager:   addonm,
		BackupManager:  backupm,
		ProfileManager: profilem,
		Store:          localStorage,
		SocialClient:   socialc,
	}, nil
}
