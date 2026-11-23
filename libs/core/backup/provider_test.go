package backup

import (
	"context"
	"errors"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestProviderDriverRegistry_AllFiveProvidersContract(t *testing.T) {
	drivers := ListProviderDrivers()
	if len(drivers) != 5 {
		t.Fatalf("expected 5 registered drivers, got %d", len(drivers))
	}

	expected := []struct {
		id              string
		authMode        CloudAuthMode
		accountProvider string
		defaultPrefix   string
	}{
		{"gdrive", CloudAuthModeOAuth, "google", "MundusBackups"},
		{"onedrive", CloudAuthModeOAuth, "microsoft", "MundusBackups"},
		{"dropbox", CloudAuthModeOAuth, "", "MundusBackups"},
		{"s3", CloudAuthModeCredentials, "", ""},
		{"azure", CloudAuthModeCredentials, "", "MundusBackups"},
	}

	for i, exp := range expected {
		d := drivers[i]
		if d.ID() != exp.id {
			t.Errorf("driver[%d].ID() = %q, want %q", i, d.ID(), exp.id)
		}
		if d.AuthMode() != exp.authMode {
			t.Errorf("%s AuthMode() = %q, want %q", d.ID(), d.AuthMode(), exp.authMode)
		}
		if d.AccountProviderID() != exp.accountProvider {
			t.Errorf("%s AccountProviderID() = %q, want %q", d.ID(), d.AccountProviderID(), exp.accountProvider)
		}
		if d.DefaultPrefix() != exp.defaultPrefix {
			t.Errorf("%s DefaultPrefix() = %q, want %q", d.ID(), d.DefaultPrefix(), exp.defaultPrefix)
		}
		if d.DisplayName() == "" {
			t.Errorf("%s DisplayName() should not be empty", d.ID())
		}
		if !store.IsCloudProvider(d.ID()) {
			t.Errorf("store.IsCloudProvider(%q) = false, want true", d.ID())
		}
		if store.DefaultCloudDestinationName(d.ID()) != d.DisplayName() {
			t.Errorf("DefaultCloudDestinationName(%q) = %q, driver.DisplayName() = %q", d.ID(), store.DefaultCloudDestinationName(d.ID()), d.DisplayName())
		}

		resolved, err := GetProviderDriver(d.ID())
		if err != nil || resolved.ID() != d.ID() {
			t.Errorf("GetProviderDriver(%q) failed: resolved=%v err=%v", d.ID(), resolved, err)
		}
	}

	if _, err := GetProviderDriver("local"); err == nil {
		t.Error("expected error from GetProviderDriver(\"local\")")
	}
	if _, err := GetProviderDriver("unknown"); err == nil {
		t.Error("expected error from GetProviderDriver(\"unknown\")")
	}
}

func TestProviderDriver_AuthenticateDisconnectAndValidate(t *testing.T) {
	ctx := context.Background()

	for _, d := range ListProviderDrivers() {
		if d.AuthMode() == CloudAuthModeOAuth {
			dest := store.CloudDestination{
				ID:         d.ID() + "-1",
				Provider:   d.ID(),
				UseAccount: true,
				OAuthToken: `{"access_token":"tok"}`,
			}
			if err := d.Disconnect(&dest); err != nil {
				t.Fatalf("%s Disconnect failed: %v", d.ID(), err)
			}
			if dest.OAuthToken != "" || dest.UseAccount {
				t.Fatalf("%s Disconnect did not clear OAuthToken & UseAccount: %+v", d.ID(), dest)
			}

			// Privacy guard blocks Authenticate
			stOptedOut := &mockStorerForBackup{
				config: store.Config{CloudBackupsEnabled: false},
			}
			err := d.Authenticate(ctx, ProviderAuthenticateInput{
				Storer: stOptedOut,
				Dest:   dest,
			})
			if !errors.Is(err, privacy.ErrServiceOptedOut) {
				t.Fatalf("%s Authenticate expected ErrServiceOptedOut, got %v", d.ID(), err)
			}

			// AccountAuthFn delegation works for account-backed OAuth drivers
			if d.AccountProviderID() != "" {
				stEnabled := &mockStorerForBackup{
					config: store.Config{
						CloudBackupsEnabled:  true,
						MundusAccountEnabled: true,
					},
				}
				var calledAccountProvider string
				err := d.Authenticate(ctx, ProviderAuthenticateInput{
					Storer: stEnabled,
					Dest: store.CloudDestination{
						ID:         d.ID() + "-acc",
						Provider:   d.ID(),
						UseAccount: true,
					},
					AccountAuthFn: func(accountProvider string) error {
						calledAccountProvider = accountProvider
						return nil
					},
				})
				if err != nil {
					t.Fatalf("%s AccountAuthFn failed: %v", d.ID(), err)
				}
				if calledAccountProvider != d.AccountProviderID() {
					t.Fatalf("%s called AccountAuthFn(%q), want %q", d.ID(), calledAccountProvider, d.AccountProviderID())
				}
			}
		} else {
			if err := d.ValidateConfig(store.CloudDestination{ID: d.ID() + "-1", Provider: d.ID()}); err == nil {
				t.Errorf("%s ValidateConfig should fail when credentials config is missing", d.ID())
			}
			if err := d.Authenticate(ctx, ProviderAuthenticateInput{}); err == nil {
				t.Errorf("%s Authenticate should reject OAuth on credentials driver", d.ID())
			}
			if err := d.Disconnect(&store.CloudDestination{ID: d.ID() + "-1", Provider: d.ID()}); err == nil {
				t.Errorf("%s Disconnect should reject OAuth on credentials driver", d.ID())
			}
		}
	}
}
