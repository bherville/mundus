package cli

import (
	"fmt"
	"net/http"
	"os"
	"time"

	"github.com/spf13/viper"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/backup"
	"gitlab.com/bherville/mundus/libs/core/characters"
	"gitlab.com/bherville/mundus/libs/core/feedback"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/provider/catalog"
	"gitlab.com/bherville/mundus/libs/core/provider/composite"
	"gitlab.com/bherville/mundus/libs/core/provider/esoui"
	"gitlab.com/bherville/mundus/libs/core/provider/mundus"
	"gitlab.com/bherville/mundus/libs/core/social"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/core/vendors"
)

// Context holds the backend dependencies for CLI commands
type Context struct {
	AddonManager     *manager.AddonManager
	BackupManager    *backup.Manager
	ProfileManager   *profile.Manager
	CharacterManager *characters.Manager
	Store            store.LocalStorer
	AccountClient    *account.Client
	SocialClient     *social.Client
	VendorManager    *vendors.Manager
	FeedbackClient   *feedback.Client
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

	var ttl time.Duration = 1 * time.Hour
	if cfg, err := localStorage.GetConfig(); err == nil && cfg.CatalogCacheTTL > 0 {
		ttl = time.Duration(cfg.CatalogCacheTTL) * time.Second
	}

	keyID := os.Getenv("B2_ADDON_READ_KEY_ID")
	appKey := os.Getenv("B2_ADDON_READ_APP_KEY")
	mundusProvider := mundus.NewMundusProvider(keyID, appKey)
	compProvider := composite.New(esoui.NewESOUIProvider(), mundusProvider)
	provider := catalog.New(compProvider, ttl)
	addonm := manager.New(provider, localStorage)
	backupm := backup.NewManager(localStorage)
	profilem := profile.NewManager(localStorage)

	cfg, _ := localStorage.GetConfig()
	accountc := account.NewClient(cfg.AccountSessionToken)
	accountc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, localStorage, privacy.ServiceMundusAccount))
	backupm.SetAccountClient(accountc)
	accountc.SetOnUnauthorized(func() {
		if c, err := localStorage.GetConfig(); err == nil {
			c.AccountUserID = ""
			c.AccountAuthUserID = ""
			c.AccountHandle = ""
			c.AccountDisplayName = ""
			c.AccountEmail = ""
			c.AccountEmailVerified = false
			c.AccountSessionToken = ""
			c.AccountLinkedProviders = nil
			_ = localStorage.SaveConfig(c)
		}
	})

	socialc := social.NewClient(cfg.SocialToken)
	socialc.SetTokenProvider(func() string {
		if c, err := localStorage.GetConfig(); err == nil {
			if c.AccountSessionToken != "" && privacy.IsEnabled(c, privacy.ServiceMundusAccount) {
				return c.AccountSessionToken
			}
			return c.SocialToken
		}
		return cfg.SocialToken
	})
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

	charm, _ := characters.NewManager(localStorage, "")
	feedbackc := feedback.NewClient()
	feedbackc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, localStorage, privacy.ServiceFeedback))

	return &Context{
		AddonManager:     addonm,
		BackupManager:    backupm,
		ProfileManager:   profilem,
		CharacterManager: charm,
		Store:            localStorage,
		AccountClient:    accountc,
		SocialClient:     socialc,
		VendorManager:    vendors.NewManager(localStorage),
		FeedbackClient:   feedbackc,
	}, nil
}
