package cli

import (
	"context"
	"fmt"
	"strings"

	"github.com/pkg/browser"
	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
)

var (
	accountLoginProvider string
	accountLoginDevice   bool
	accountOpenURL       = browser.OpenURL
)

var accountCmd = &cobra.Command{
	Use:   "account",
	Short: "Manage your Mundus Account and linked identity providers",
	Long:  `Sign in to your Mundus Account with Google, GitLab, or Microsoft, link an existing social @handle, and manage linked sign-in providers.`,
}

func persistAccountSession(storer store.LocalStorer, sess *account.AccountSession, token string) error {
	cfg, err := storer.GetConfig()
	if err != nil {
		return err
	}
	if sess != nil {
		cfg.AccountUserID = sess.UserID
		cfg.AccountAuthUserID = sess.AuthUserID
		cfg.AccountHandle = sess.Handle
		cfg.AccountDisplayName = sess.DisplayName
		cfg.AccountEmail = sess.Email
		cfg.AccountEmailVerified = sess.EmailVerified
		providers := make([]store.AccountLinkedProvider, 0, len(sess.LinkedProviders))
		for _, p := range sess.LinkedProviders {
			providers = append(providers, store.AccountLinkedProvider{
				Provider:         p.Provider,
				AccountID:        p.AccountID,
				Scopes:           p.Scopes,
				LinkedAt:         p.LinkedAt,
				HasDriveScope:    p.HasDriveScope,
				HasOneDriveScope: p.HasOneDriveScope,
			})
		}
		cfg.AccountLinkedProviders = providers
		if sess.Handle != "" {
			cfg.SocialUserID = sess.UserID
			cfg.SocialHandle = sess.Handle
			cfg.SocialDisplayName = sess.DisplayName
		}
	}
	if token != "" {
		cfg.AccountSessionToken = token
	}
	return storer.SaveConfig(cfg)
}

func clearAccountSession(storer store.LocalStorer) error {
	cfg, err := storer.GetConfig()
	if err != nil {
		return err
	}
	cfg.AccountUserID = ""
	cfg.AccountAuthUserID = ""
	cfg.AccountHandle = ""
	cfg.AccountDisplayName = ""
	cfg.AccountEmail = ""
	cfg.AccountEmailVerified = false
	cfg.AccountSessionToken = ""
	cfg.AccountLinkedProviders = nil
	return storer.SaveConfig(cfg)
}

var accountLoginCmd = &cobra.Command{
	Use:   "login",
	Short: "Sign in to your Mundus Account via browser or device code",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceMundusAccount); err != nil {
			PrintError(err)
			return
		}

		reqCtx := cmd.Context()
		if reqCtx == nil {
			reqCtx = context.Background()
		}

		if accountLoginDevice {
			token, sess, err := account.LoginWithDeviceFlow(reqCtx, ctx.AccountClient, "mundus-cli", func(dc account.DeviceCodeResponse) {
				verifyURL := dc.VerificationURIComplete
				if verifyURL == "" {
					verifyURL = fmt.Sprintf("%s?user_code=%s", dc.VerificationURI, dc.UserCode)
				}
				fmt.Fprintf(OutWriter, "Open %s in your browser and enter code: %s\n", verifyURL, dc.UserCode)
			})
			if err != nil {
				PrintError(err)
				return
			}
			if err := persistAccountSession(ctx.Store, sess, token); err != nil {
				PrintError(err)
				return
			}
			if sess != nil {
				_ = Print(sess, []string{"HANDLE", "DISPLAY NAME", "EMAIL"}, [][]string{{"@" + sess.Handle, sess.DisplayName, sess.Email}})
			}
			return
		}

		provider := strings.ToLower(strings.TrimSpace(accountLoginProvider))
		if provider != "google" && provider != "gitlab" && provider != "microsoft" {
			PrintError(fmt.Errorf("unsupported provider %q (choose google, gitlab, or microsoft)", provider))
			return
		}

		res, err := account.LoginWithBrowser(reqCtx, ctx.AccountClient, provider, accountOpenURL)
		if err != nil {
			PrintError(err)
			return
		}
		if err := persistAccountSession(ctx.Store, &res.Account, res.Token); err != nil {
			PrintError(err)
			return
		}
		_ = Print(res.Account, []string{"HANDLE", "DISPLAY NAME", "EMAIL"}, [][]string{{"@" + res.Account.Handle, res.Account.DisplayName, res.Account.Email}})
	},
}

var accountStatusCmd = &cobra.Command{
	Use:   "status",
	Short: "Show current Mundus Account sign-in status and linked providers",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceMundusAccount); err != nil {
			PrintError(err)
			return
		}
		if cfg.AccountSessionToken == "" {
			_ = Print(map[string]interface{}{"signed_in": false}, []string{"SIGNED IN", "HANDLE"}, [][]string{{"false", "-"}})
			return
		}

		sess, err := ctx.AccountClient.GetSession(context.Background())
		if err != nil {
			PrintError(err)
			return
		}
		_ = persistAccountSession(ctx.Store, sess, "")

		providers := make([]string, 0, len(sess.LinkedProviders))
		gdriveStatus := "not linked"
		onedriveStatus := "not linked"
		for _, p := range sess.LinkedProviders {
			providers = append(providers, p.Provider)
			if strings.EqualFold(p.Provider, "google") {
				if p.HasDriveScope {
					gdriveStatus = "enabled"
				} else {
					gdriveStatus = "re-link required"
				}
			}
			if strings.EqualFold(p.Provider, "microsoft") {
				if p.HasOneDriveScope {
					onedriveStatus = "enabled"
				} else {
					onedriveStatus = "re-link required"
				}
			}
		}
		_ = Print(sess, []string{"HANDLE", "DISPLAY NAME", "EMAIL", "PROVIDERS", "GDRIVE", "ONEDRIVE"}, [][]string{
			{"@" + sess.Handle, sess.DisplayName, sess.Email, strings.Join(providers, ", "), gdriveStatus, onedriveStatus},
		})
	},
}

var accountLogoutCmd = &cobra.Command{
	Use:   "logout",
	Short: "Sign out of your Mundus Account on this device",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if cfg.AccountSessionToken != "" && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
			_ = ctx.AccountClient.SignOut(context.Background())
		}
		if err := clearAccountSession(ctx.Store); err != nil {
			PrintError(err)
			return
		}
		_ = Print(map[string]bool{"signed_out": true}, []string{"STATUS"}, [][]string{{"Signed out"}})
	},
}

var accountLinkCmd = &cobra.Command{
	Use:   "link [google|gitlab|microsoft]",
	Short: "Link an additional sign-in provider (Google, GitLab, or Microsoft) to your Mundus Account",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		provider := strings.ToLower(strings.TrimSpace(args[0]))
		if provider != "google" && provider != "gitlab" && provider != "microsoft" {
			PrintError(fmt.Errorf("unsupported provider %q (choose google, gitlab, or microsoft)", provider))
			return
		}
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceMundusAccount); err != nil {
			PrintError(err)
			return
		}
		if cfg.AccountSessionToken == "" {
			PrintError(fmt.Errorf("not signed in; run 'mundus-cli account login' first"))
			return
		}

		res, err := account.LinkProviderWithBrowser(context.Background(), ctx.AccountClient, provider, accountOpenURL)
		if err != nil {
			PrintError(err)
			return
		}
		if err := persistAccountSession(ctx.Store, &res.Account, res.Token); err != nil {
			PrintError(err)
			return
		}
		_ = Print(res.Account, []string{"HANDLE", "LINKED PROVIDER"}, [][]string{{"@" + res.Account.Handle, provider}})
	},
}

var accountUnlinkCmd = &cobra.Command{
	Use:   "unlink [google|gitlab|microsoft]",
	Short: "Unlink a secondary sign-in provider from your Mundus Account",
	Args:  cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		provider := strings.ToLower(strings.TrimSpace(args[0]))
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceMundusAccount); err != nil {
			PrintError(err)
			return
		}
		if cfg.AccountSessionToken == "" {
			PrintError(fmt.Errorf("not signed in; run 'mundus-cli account login' first"))
			return
		}

		if err := ctx.AccountClient.UnlinkIdentity(context.Background(), provider); err != nil {
			PrintError(err)
			return
		}
		sess, err := ctx.AccountClient.GetSession(context.Background())
		if err == nil && sess != nil {
			_ = persistAccountSession(ctx.Store, sess, "")
		}
		_ = Print(map[string]string{"unlinked": provider}, []string{"UNLINKED PROVIDER"}, [][]string{{provider}})
	},
}

var accountLinkHandleCmd = &cobra.Command{
	Use:   "link-handle",
	Short: "Link your existing legacy social @handle onto your Mundus Account",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceMundusAccount); err != nil {
			PrintError(err)
			return
		}
		if cfg.AccountSessionToken == "" {
			PrintError(fmt.Errorf("not signed in; run 'mundus-cli account login' first"))
			return
		}
		if cfg.SocialToken == "" {
			PrintError(fmt.Errorf("no existing legacy social handle token found"))
			return
		}

		res, err := ctx.AccountClient.LinkLegacyHandle(context.Background(), cfg.SocialToken)
		if err != nil {
			PrintError(err)
			return
		}
		if sess, err := ctx.AccountClient.GetSession(context.Background()); err == nil && sess != nil {
			_ = persistAccountSession(ctx.Store, sess, "")
		}
		_ = Print(res, []string{"HANDLE", "DISPLAY NAME"}, [][]string{{"@" + res.Handle, res.DisplayName}})
	},
}

var (
	accountPrefTimezone   string
	accountPrefTimeFormat string
)

var accountPrefsCmd = &cobra.Command{
	Use:   "prefs",
	Short: "View or update cloud-synced Mundus preferences (timezone and clock format)",
}

var accountPrefsGetCmd = &cobra.Command{
	Use:   "get",
	Short: "Show your cloud-synced timezone and clock format preferences",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceMundusAccount); err != nil {
			PrintError(err)
			return
		}
		if cfg.AccountSessionToken == "" {
			PrintError(fmt.Errorf("not signed in; run 'mundus-cli account login' first"))
			return
		}
		prefs, err := ctx.AccountClient.GetPreferences(context.Background())
		if err != nil {
			PrintError(err)
			return
		}
		_ = Print(prefs, []string{"TIMEZONE", "TIME FORMAT"}, [][]string{{prefs.Timezone, prefs.TimeFormat}})
	},
}

var accountPrefsSetCmd = &cobra.Command{
	Use:   "set",
	Short: "Update your cloud-synced timezone and/or clock format preferences",
	Run: func(cmd *cobra.Command, args []string) {
		tz := strings.TrimSpace(accountPrefTimezone)
		tf := strings.TrimSpace(accountPrefTimeFormat)
		if tz == "" && tf == "" {
			PrintError(fmt.Errorf("specify at least one of --timezone or --time-format"))
			return
		}
		if tf != "" && tf != "12h" && tf != "24h" {
			PrintError(fmt.Errorf("invalid --time-format %q: expected 12h or 24h", tf))
			return
		}
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}
		cfg, err := ctx.Store.GetConfig()
		if err != nil {
			PrintError(err)
			return
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceMundusAccount); err != nil {
			PrintError(err)
			return
		}
		if cfg.AccountSessionToken == "" {
			PrintError(fmt.Errorf("not signed in; run 'mundus-cli account login' first"))
			return
		}
		patch := account.AccountPreferencesPatch{
			Timezone:   tz,
			TimeFormat: tf,
			Preferences: &account.AccountPreferencesMap{
				Vendors: &account.VendorsPreferences{
					Timezone:   tz,
					TimeFormat: tf,
				},
			},
		}
		prefs, err := ctx.AccountClient.UpdatePreferences(context.Background(), patch)
		if err != nil {
			PrintError(err)
			return
		}
		_ = Print(prefs, []string{"TIMEZONE", "TIME FORMAT"}, [][]string{{prefs.Timezone, prefs.TimeFormat}})
	},
}

func init() {
	accountLoginCmd.Flags().StringVar(&accountLoginProvider, "provider", "google", "Identity provider for browser sign-in (google, gitlab, microsoft)")
	accountLoginCmd.Flags().BoolVar(&accountLoginDevice, "device", false, "Use device authorization code flow (for headless terminals)")
	accountPrefsSetCmd.Flags().StringVar(&accountPrefTimezone, "timezone", "", "IANA timezone identifier (e.g. America/Chicago, Europe/Berlin, UTC)")
	accountPrefsSetCmd.Flags().StringVar(&accountPrefTimeFormat, "time-format", "", "Clock format (12h or 24h)")

	accountPrefsCmd.AddCommand(accountPrefsGetCmd)
	accountPrefsCmd.AddCommand(accountPrefsSetCmd)

	accountCmd.AddCommand(accountLoginCmd)
	accountCmd.AddCommand(accountStatusCmd)
	accountCmd.AddCommand(accountLogoutCmd)
	accountCmd.AddCommand(accountLinkCmd)
	accountCmd.AddCommand(accountUnlinkCmd)
	accountCmd.AddCommand(accountLinkHandleCmd)
	accountCmd.AddCommand(accountPrefsCmd)

	rootCmd.AddCommand(accountCmd)
}
