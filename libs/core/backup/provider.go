package backup

import (
	"context"
	"fmt"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// CloudAuthMode classifies how a remote storage provider authenticates.
type CloudAuthMode string

const (
	CloudAuthModeOAuth       CloudAuthMode = "oauth"
	CloudAuthModeCredentials CloudAuthMode = "credentials"
)

// ProviderAuthenticateInput supplies runtime dependencies for initiating provider authentication.
type ProviderAuthenticateInput struct {
	Storer store.LocalStorer
	Dest   store.CloudDestination
	// AccountAuthFn optionally delegates account-backed OAuth login/linking (such as Desktop Wails flows).
	// When nil (for example CLI standalone OAuth), the driver falls back to standalone PKCE auth.
	AccountAuthFn func(accountProvider string) error
}

// CloudProviderDriver defines the strict unified contract implemented by every remote backup storage backend.
type CloudProviderDriver interface {
	ID() string
	DisplayName() string
	AuthMode() CloudAuthMode
	AccountProviderID() string
	DefaultPrefix() string
	OpenStorage(ctx context.Context, storer store.LocalStorer, accClient *account.Client, dest store.CloudDestination, scopedPrefix string) (Storage, error)
	Authenticate(ctx context.Context, in ProviderAuthenticateInput) error
	Disconnect(dest *store.CloudDestination) error
	ValidateConfig(dest store.CloudDestination) error
}

var (
	orderedProviderDrivers = []CloudProviderDriver{
		gdriveProviderDriver{},
		onedriveProviderDriver{},
		dropboxProviderDriver{},
		s3ProviderDriver{},
		azureProviderDriver{},
	}
	providerDriversByID = func() map[string]CloudProviderDriver {
		m := make(map[string]CloudProviderDriver, len(orderedProviderDrivers))
		for _, d := range orderedProviderDrivers {
			m[d.ID()] = d
		}
		return m
	}()
)

// GetProviderDriver resolves a registered CloudProviderDriver by provider ID.
func GetProviderDriver(provider string) (CloudProviderDriver, error) {
	key := strings.ToLower(strings.TrimSpace(provider))
	if d, ok := providerDriversByID[key]; ok {
		return d, nil
	}
	return nil, fmt.Errorf("unsupported cloud provider %q", provider)
}

// ListProviderDrivers returns all registered cloud storage drivers in canonical display order.
func ListProviderDrivers() []CloudProviderDriver {
	out := make([]CloudProviderDriver, len(orderedProviderDrivers))
	copy(out, orderedProviderDrivers)
	return out
}

func validateOAuthAuthenticatePreconditions(in ProviderAuthenticateInput) (store.Config, error) {
	if in.Storer == nil {
		return store.Config{}, fmt.Errorf("store not initialized")
	}
	cfg, err := in.Storer.GetConfig()
	if err != nil {
		return store.Config{}, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return store.Config{}, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}
	return cfg, nil
}

func clearOAuthDestinationCredentials(dest *store.CloudDestination) error {
	if dest == nil {
		return fmt.Errorf("destination is required")
	}
	dest.OAuthToken = ""
	dest.UseAccount = false
	return nil
}

// --- Google Drive ---

type gdriveProviderDriver struct{}

func (gdriveProviderDriver) ID() string                { return "gdrive" }
func (gdriveProviderDriver) DisplayName() string       { return "Google Drive" }
func (gdriveProviderDriver) AuthMode() CloudAuthMode   { return CloudAuthModeOAuth }
func (gdriveProviderDriver) AccountProviderID() string { return "google" }
func (gdriveProviderDriver) DefaultPrefix() string     { return "MundusBackups" }

func (gdriveProviderDriver) OpenStorage(ctx context.Context, storer store.LocalStorer, accClient *account.Client, dest store.CloudDestination, scopedPrefix string) (Storage, error) {
	return NewGDriveStorage(ctx, storer, accClient, dest, scopedPrefix)
}

func (d gdriveProviderDriver) Authenticate(_ context.Context, in ProviderAuthenticateInput) error {
	cfg, err := validateOAuthAuthenticatePreconditions(in)
	if err != nil {
		return err
	}
	if in.Dest.UseAccount && in.AccountAuthFn != nil && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
		return in.AccountAuthFn(d.AccountProviderID())
	}
	return AuthenticateGDriveDestination(in.Storer, in.Dest.ID)
}

func (gdriveProviderDriver) Disconnect(dest *store.CloudDestination) error {
	return clearOAuthDestinationCredentials(dest)
}

func (gdriveProviderDriver) ValidateConfig(_ store.CloudDestination) error {
	return nil
}

// --- Microsoft OneDrive ---

type onedriveProviderDriver struct{}

func (onedriveProviderDriver) ID() string                { return "onedrive" }
func (onedriveProviderDriver) DisplayName() string       { return "Microsoft OneDrive" }
func (onedriveProviderDriver) AuthMode() CloudAuthMode   { return CloudAuthModeOAuth }
func (onedriveProviderDriver) AccountProviderID() string { return "microsoft" }
func (onedriveProviderDriver) DefaultPrefix() string     { return "MundusBackups" }

func (onedriveProviderDriver) OpenStorage(ctx context.Context, storer store.LocalStorer, accClient *account.Client, dest store.CloudDestination, scopedPrefix string) (Storage, error) {
	return NewOneDriveStorage(ctx, storer, accClient, dest, scopedPrefix)
}

func (d onedriveProviderDriver) Authenticate(_ context.Context, in ProviderAuthenticateInput) error {
	cfg, err := validateOAuthAuthenticatePreconditions(in)
	if err != nil {
		return err
	}
	if in.Dest.UseAccount && in.AccountAuthFn != nil && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
		return in.AccountAuthFn(d.AccountProviderID())
	}
	return AuthenticateOneDriveDestination(in.Storer, in.Dest.ID, in.Dest.ClientID)
}

func (onedriveProviderDriver) Disconnect(dest *store.CloudDestination) error {
	return clearOAuthDestinationCredentials(dest)
}

func (onedriveProviderDriver) ValidateConfig(_ store.CloudDestination) error {
	return nil
}

// --- Dropbox ---

type dropboxProviderDriver struct{}

func (dropboxProviderDriver) ID() string                { return "dropbox" }
func (dropboxProviderDriver) DisplayName() string       { return "Dropbox" }
func (dropboxProviderDriver) AuthMode() CloudAuthMode   { return CloudAuthModeOAuth }
func (dropboxProviderDriver) AccountProviderID() string { return "" }
func (dropboxProviderDriver) DefaultPrefix() string     { return "MundusBackups" }

func (dropboxProviderDriver) OpenStorage(ctx context.Context, storer store.LocalStorer, _ *account.Client, dest store.CloudDestination, scopedPrefix string) (Storage, error) {
	return NewDropboxStorage(ctx, storer, dest, scopedPrefix)
}

func (dropboxProviderDriver) Authenticate(_ context.Context, in ProviderAuthenticateInput) error {
	if _, err := validateOAuthAuthenticatePreconditions(in); err != nil {
		return err
	}
	return AuthenticateDropboxDestination(in.Storer, in.Dest.ID, in.Dest.ClientID)
}

func (dropboxProviderDriver) Disconnect(dest *store.CloudDestination) error {
	return clearOAuthDestinationCredentials(dest)
}

func (dropboxProviderDriver) ValidateConfig(_ store.CloudDestination) error {
	return nil
}

// --- S3 Compatible ---

type s3ProviderDriver struct{}

func (s3ProviderDriver) ID() string                { return "s3" }
func (s3ProviderDriver) DisplayName() string       { return "S3 Compatible" }
func (s3ProviderDriver) AuthMode() CloudAuthMode   { return CloudAuthModeCredentials }
func (s3ProviderDriver) AccountProviderID() string { return "" }
func (s3ProviderDriver) DefaultPrefix() string     { return "" }

func (d s3ProviderDriver) OpenStorage(ctx context.Context, storer store.LocalStorer, _ *account.Client, dest store.CloudDestination, scopedPrefix string) (Storage, error) {
	if err := d.ValidateConfig(dest); err != nil {
		return nil, err
	}
	return NewS3StorageWithStorer(ctx, *dest.S3Config, scopedPrefix, storer)
}

func (d s3ProviderDriver) Authenticate(_ context.Context, _ ProviderAuthenticateInput) error {
	return fmt.Errorf("provider %q uses static credentials instead of OAuth authentication", d.ID())
}

func (d s3ProviderDriver) Disconnect(_ *store.CloudDestination) error {
	return fmt.Errorf("provider %q does not use OAuth authentication", d.ID())
}

func (s3ProviderDriver) ValidateConfig(dest store.CloudDestination) error {
	if dest.S3Config == nil || strings.TrimSpace(dest.S3Config.Bucket) == "" {
		return fmt.Errorf("S3 bucket not configured")
	}
	return nil
}

// --- Azure Storage Account ---

type azureProviderDriver struct{}

func (azureProviderDriver) ID() string                { return "azure" }
func (azureProviderDriver) DisplayName() string       { return "Azure Storage" }
func (azureProviderDriver) AuthMode() CloudAuthMode   { return CloudAuthModeCredentials }
func (azureProviderDriver) AccountProviderID() string { return "" }
func (azureProviderDriver) DefaultPrefix() string     { return "MundusBackups" }

func (d azureProviderDriver) OpenStorage(ctx context.Context, storer store.LocalStorer, _ *account.Client, dest store.CloudDestination, scopedPrefix string) (Storage, error) {
	if err := d.ValidateConfig(dest); err != nil {
		return nil, err
	}
	return NewAzureStorageWithStorer(ctx, *dest.AzureConfig, scopedPrefix, storer)
}

func (d azureProviderDriver) Authenticate(_ context.Context, _ ProviderAuthenticateInput) error {
	return fmt.Errorf("provider %q uses static credentials instead of OAuth authentication", d.ID())
}

func (d azureProviderDriver) Disconnect(_ *store.CloudDestination) error {
	return fmt.Errorf("provider %q does not use OAuth authentication", d.ID())
}

func (azureProviderDriver) ValidateConfig(dest store.CloudDestination) error {
	if dest.AzureConfig == nil {
		return fmt.Errorf("Azure Storage configuration is required")
	}
	az := dest.AzureConfig
	authMode := strings.ToLower(strings.TrimSpace(az.AuthMode))
	if authMode == "" {
		switch {
		case strings.TrimSpace(az.ConnectionString) != "":
			authMode = "connection_string"
		case strings.TrimSpace(az.SASToken) != "":
			authMode = "sas_token"
		default:
			authMode = "account_key"
		}
	}
	switch authMode {
	case "connection_string":
		if strings.TrimSpace(az.ConnectionString) == "" {
			return fmt.Errorf("Azure Storage connection string is required")
		}
	case "sas_token":
		if strings.TrimSpace(az.AccountName) == "" || strings.TrimSpace(az.SASToken) == "" {
			return fmt.Errorf("Azure Storage account name and SAS token are required")
		}
	case "account_key":
		if strings.TrimSpace(az.AccountName) == "" || strings.TrimSpace(az.AccountKey) == "" {
			return fmt.Errorf("Azure Storage account name and account key are required")
		}
	default:
		return fmt.Errorf("unsupported Azure Storage auth mode %q", az.AuthMode)
	}
	return nil
}
