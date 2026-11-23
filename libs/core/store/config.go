package store

import (
	"encoding/json"
	"os"
	"sync"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/privacy"
)

// viperMu serializes access to the global Viper instance and config file operations.
var viperMu sync.Mutex

// Config holds the application configuration.
type S3Config struct {
	Endpoint  string `json:"endpoint" mapstructure:"endpoint"`
	Region    string `json:"region" mapstructure:"region"`
	Bucket    string `json:"bucket" mapstructure:"bucket"`
	AccessKey string `json:"access_key" mapstructure:"access_key"`
	SecretKey string `json:"secret_key" mapstructure:"secret_key"`
}

// AzureStorageConfig holds configuration for an Azure Storage Account (Blob Storage) destination.
type AzureStorageConfig struct {
	AccountName      string `json:"account_name" mapstructure:"account_name"`
	Container        string `json:"container" mapstructure:"container"`
	AuthMode         string `json:"auth_mode" mapstructure:"auth_mode"` // "connection_string", "account_key", "sas_token"
	ConnectionString string `json:"connection_string,omitempty" mapstructure:"connection_string"`
	AccountKey       string `json:"account_key,omitempty" mapstructure:"account_key"`
	SASToken         string `json:"sas_token,omitempty" mapstructure:"sas_token"`
	Endpoint         string `json:"endpoint,omitempty" mapstructure:"endpoint"`
}

// CloudDestination represents a single configured remote cloud backup/sync target.
type CloudDestination struct {
	ID          string              `json:"id" mapstructure:"id"`
	Name        string              `json:"name" mapstructure:"name"`
	Provider    string              `json:"provider" mapstructure:"provider"` // "gdrive", "onedrive", "dropbox", "s3", "azure"
	Enabled     bool                `json:"enabled" mapstructure:"enabled"`
	SyncEnabled bool                `json:"sync_enabled" mapstructure:"sync_enabled"`
	Prefix      string              `json:"prefix,omitempty" mapstructure:"prefix"`
	S3Config    *S3Config           `json:"s3_config,omitempty" mapstructure:"s3_config"`
	AzureConfig *AzureStorageConfig `json:"azure_config,omitempty" mapstructure:"azure_config"`
	OAuthToken  string              `json:"oauth_token,omitempty" mapstructure:"oauth_token"`
	ClientID    string              `json:"client_id,omitempty" mapstructure:"client_id"`
	UseAccount  bool                `json:"use_account,omitempty" mapstructure:"use_account"`
}

type Context struct {
	Name               string `json:"name" mapstructure:"name"`
	AddonPath          string `json:"addon_path" mapstructure:"addon_path"`
	SavedVariablesPath string `json:"saved_variables_path" mapstructure:"saved_variables_path"`
}

type Config struct {
	AddonPath                   string                  `json:"addon_path" mapstructure:"addon_path"`                     // Deprecated: use Contexts
	SavedVariablesPath          string                  `json:"saved_variables_path" mapstructure:"saved_variables_path"` // Deprecated: use Contexts
	Contexts                    map[string]Context      `json:"contexts" mapstructure:"contexts"`
	DefaultContext              string                  `json:"default_context" mapstructure:"default_context"`
	BackupPath                  string                  `json:"backup_path" mapstructure:"backup_path"`
	CloudProvider               string                  `json:"cloud_provider" mapstructure:"cloud_provider"` // "local", "gdrive", "onedrive", "dropbox", "s3", "azure"
	CloudBackupPrefix           string                  `json:"cloud_backup_prefix" mapstructure:"cloud_backup_prefix"`
	S3Config                    S3Config                `json:"s3_config" mapstructure:"s3_config"`
	AzureConfig                 AzureStorageConfig      `json:"azure_config,omitempty" mapstructure:"azure_config"`
	GDriveToken                 string                  `json:"gdrive_token" mapstructure:"gdrive_token"`
	OneDriveToken               string                  `json:"onedrive_token,omitempty" mapstructure:"onedrive_token"`
	DropboxToken                string                  `json:"dropbox_token,omitempty" mapstructure:"dropbox_token"`
	CloudDestinations           []CloudDestination      `json:"cloud_destinations,omitempty" mapstructure:"cloud_destinations"`
	ActiveBackend               string                  `json:"active_backend" mapstructure:"active_backend"`
	APIKeys                     map[string]string       `json:"api_keys" mapstructure:"api_keys"`
	Version                     string                  `json:"version" mapstructure:"version"`
	SetupComplete               bool                    `json:"setup_complete" mapstructure:"setup_complete"` // True if setup wizard is done
	IgnoredAppVersion           string                  `json:"ignored_app_version" mapstructure:"ignored_app_version"`
	UpdateCheckPrompted         bool                    `json:"update_check_prompted" mapstructure:"update_check_prompted"`
	AutoCheckUpdates            bool                    `json:"auto_check_updates" mapstructure:"auto_check_updates"`
	AutoCheckAddonUpdates       bool                    `json:"auto_check_addon_updates" mapstructure:"auto_check_addon_updates"`
	ShareShortenerEnabled       bool                    `json:"share_shortener_enabled" mapstructure:"share_shortener_enabled"`
	LoadRemoteMedia             bool                    `json:"load_remote_media" mapstructure:"load_remote_media"`
	LastUpdateCheck             string                  `json:"last_update_check" mapstructure:"last_update_check"`
	Theme                       string                  `json:"theme" mapstructure:"theme"`
	Locale                      string                  `json:"locale" mapstructure:"locale"`
	QueueConcurrentDownloads    int                     `json:"queue_concurrent_downloads" mapstructure:"queue_concurrent_downloads"`
	QueueConcurrentUpdateChecks int                     `json:"queue_concurrent_update_checks" mapstructure:"queue_concurrent_update_checks"`
	QueueConcurrentAutoLinks    int                     `json:"queue_concurrent_auto_links" mapstructure:"queue_concurrent_auto_links"`
	QueueUpdateCheckDelayMs     int                     `json:"queue_update_check_delay_ms" mapstructure:"queue_update_check_delay_ms"`
	WindowWidth                 int                     `json:"window_width,omitempty" mapstructure:"window_width"`
	WindowHeight                int                     `json:"window_height,omitempty" mapstructure:"window_height"`
	WindowPosX                  int                     `json:"window_pos_x,omitempty" mapstructure:"window_pos_x"`
	WindowPosY                  int                     `json:"window_pos_y,omitempty" mapstructure:"window_pos_y"`
	WindowMaximized             bool                    `json:"window_maximized,omitempty" mapstructure:"window_maximized"`
	CatalogCacheTTL             int                     `json:"catalog_cache_ttl" mapstructure:"catalog_cache_ttl"`
	EnableNotifications         bool                    `json:"enable_notifications" mapstructure:"enable_notifications"`
	FollowedAuthors             []domain.FollowedAuthor `json:"followed_authors" mapstructure:"followed_authors"`
	AuthorLinks                 []domain.AuthorLink     `json:"author_links" mapstructure:"author_links"`
	LastSeenAppVersion          string                  `json:"last_seen_app_version" mapstructure:"last_seen_app_version"`
	SuppressedPrompts           map[string]bool         `json:"suppressed_prompts" mapstructure:"suppressed_prompts"`
	AcknowledgedPrivacyServices map[string]bool         `json:"acknowledged_privacy_services" mapstructure:"acknowledged_privacy_services"`
	DefaultStartPage            string                  `json:"default_start_page,omitempty" mapstructure:"default_start_page"`
	DashboardCards              []string                `json:"dashboard_cards,omitempty" mapstructure:"dashboard_cards"`
	HasSeenDashboard            bool                    `json:"has_seen_dashboard" mapstructure:"has_seen_dashboard"`
	WeeklyVendorsEnabled        bool                    `json:"weekly_vendors_enabled" mapstructure:"weekly_vendors_enabled"`
	AdvisorDataExport           bool                    `json:"advisor_data_export" mapstructure:"advisor_data_export"`
	VendorWatchlist             []domain.VendorWatchItem `json:"vendor_watchlist,omitempty" mapstructure:"vendor_watchlist"`
	ManualOwnedItems            []string                `json:"manual_owned_items,omitempty" mapstructure:"manual_owned_items"`
	NotifiedVendorRotations     map[string]string       `json:"notified_vendor_rotations,omitempty" mapstructure:"notified_vendor_rotations"`
	SocialEnabled               bool                    `json:"social_enabled" mapstructure:"social_enabled"`
	SocialUserID                string                  `json:"social_user_id,omitempty" mapstructure:"social_user_id"`
	SocialHandle                string                  `json:"social_handle,omitempty" mapstructure:"social_handle"`
	SocialDisplayName           string                  `json:"social_display_name,omitempty" mapstructure:"social_display_name"`
	SocialEmail                 string                  `json:"social_email,omitempty" mapstructure:"social_email"`
	SocialEmailVerified         bool                    `json:"social_email_verified" mapstructure:"social_email_verified"`
	SocialToken                 string                  `json:"social_token,omitempty" mapstructure:"social_token"`
	SocialPrivacyMode           string                  `json:"social_privacy_mode,omitempty" mapstructure:"social_privacy_mode"`       // "public", "friends_only", "private"
	SocialDiscoverability       string                  `json:"social_discoverability,omitempty" mapstructure:"social_discoverability"` // "public", "friends_only", "private"
	SocialSharingPrivacy        string                  `json:"social_sharing_privacy,omitempty" mapstructure:"social_sharing_privacy"` // "public", "friends_only", "private"
	// SocialProfileResetNotice is set when the server revoked/removed the user's social profile,
	// and persists until the user claims a new handle or dismisses the notice.
	SocialProfileResetNotice bool                  `json:"social_profile_reset_notice,omitempty" mapstructure:"social_profile_reset_notice"`
	CustomAccounts           []domain.AccountScope          `json:"custom_accounts,omitempty" mapstructure:"custom_accounts"`
	HiddenScopes             []string                       `json:"hidden_scopes,omitempty" mapstructure:"hidden_scopes"`
	ProfileLinks             map[string]string              `json:"profile_links,omitempty" mapstructure:"profile_links"`
	CompletedOnboarding      map[string]string              `json:"completed_onboarding,omitempty" mapstructure:"completed_onboarding"`
	WidgetLayouts            map[string]WidgetSurfaceLayout `json:"widget_layouts,omitempty" mapstructure:"widget_layouts"`
	MCPHTTPEnabled           bool                           `json:"mcp_http_enabled" mapstructure:"mcp_http_enabled"`
	MCPHTTPPort              int                            `json:"mcp_http_port" mapstructure:"mcp_http_port"`
	MCPAuthToken             string                         `json:"mcp_http_token,omitempty" mapstructure:"mcp_http_token"`
	MCPAllowWrites           bool                           `json:"mcp_allow_writes" mapstructure:"mcp_allow_writes"`
	CharactersAutoPortrait     bool                           `json:"characters_auto_portrait" mapstructure:"characters_auto_portrait"`
	HiddenMountPetCharacters   []string                       `json:"hidden_mount_pet_characters,omitempty" mapstructure:"hidden_mount_pet_characters"`
	CharacterTags              map[string]domain.CharacterTags `json:"character_tags,omitempty" mapstructure:"character_tags"`
	AddonTags                map[string][]string            `json:"addon_tags,omitempty" mapstructure:"addon_tags"`
	CharacterAutoSwitch      domain.CharacterAutoSwitchConfig `json:"character_auto_switch" mapstructure:"character_auto_switch"`
	FeedbackEnabled          bool                           `json:"feedback_enabled" mapstructure:"feedback_enabled"`
	FeedbackMetadataMode     string                         `json:"feedback_metadata_mode,omitempty" mapstructure:"feedback_metadata_mode"`
	MundusAccountEnabled     bool                           `json:"mundus_account_enabled" mapstructure:"mundus_account_enabled"`
	AccountUserID            string                         `json:"account_user_id,omitempty" mapstructure:"account_user_id"`
	AccountAuthUserID        string                         `json:"account_auth_user_id,omitempty" mapstructure:"account_auth_user_id"`
	AccountHandle            string                         `json:"account_handle,omitempty" mapstructure:"account_handle"`
	AccountDisplayName       string                         `json:"account_display_name,omitempty" mapstructure:"account_display_name"`
	AccountEmail             string                         `json:"account_email,omitempty" mapstructure:"account_email"`
	AccountEmailVerified     bool                           `json:"account_email_verified,omitempty" mapstructure:"account_email_verified"`
	AccountSessionToken         string                         `json:"account_session_token,omitempty" mapstructure:"account_session_token"`
	AccountLinkedProviders      []AccountLinkedProvider        `json:"account_linked_providers,omitempty" mapstructure:"account_linked_providers"`
	CloudBackupsEnabled         bool                           `json:"cloud_backups_enabled" mapstructure:"cloud_backups_enabled"`
	AutoSyncEnabled             *bool                          `json:"auto_sync_enabled,omitempty" mapstructure:"auto_sync_enabled"`
	SyncRetentionCount          int                            `json:"sync_retention_count,omitempty" mapstructure:"sync_retention_count"`
	SyncDeviceID                string                         `json:"sync_device_id,omitempty" mapstructure:"sync_device_id"`
	SyncDeviceName              string                         `json:"sync_device_name,omitempty" mapstructure:"sync_device_name"`
	LastSyncedRevision          map[string]int64               `json:"last_synced_revision,omitempty" mapstructure:"last_synced_revision"`
	LastSyncedHash              map[string]string              `json:"last_synced_hash,omitempty" mapstructure:"last_synced_hash"`
	LastSyncedAt                map[string]string              `json:"last_synced_at,omitempty" mapstructure:"last_synced_at"`
	BackupIncludeSavedVariables *bool                          `json:"backup_include_saved_variables,omitempty" mapstructure:"backup_include_saved_variables"`
	BackupIncludeAddonList      *bool                          `json:"backup_include_addon_list,omitempty" mapstructure:"backup_include_addon_list"`
	BackupIncludeProfiles       *bool                          `json:"backup_include_profiles,omitempty" mapstructure:"backup_include_profiles"`
	BackupIncludePreferences    *bool                          `json:"backup_include_preferences,omitempty" mapstructure:"backup_include_preferences"`
	BackupIncludeSocialIdentity bool                           `json:"backup_include_social_identity" mapstructure:"backup_include_social_identity"`
	BackupEncryptionEnabled     bool                           `json:"backup_encryption_enabled" mapstructure:"backup_encryption_enabled"`
	BackupVaultKey              string                         `json:"backup_vault_key,omitempty" mapstructure:"backup_vault_key"`
	BackupEnvelopeHeader        string                         `json:"backup_envelope_header,omitempty" mapstructure:"backup_envelope_header"`
}

// AccountLinkedProvider stores cached metadata for a third-party identity linked to the user's Mundus Account.
type AccountLinkedProvider struct {
	Provider         string   `json:"provider" mapstructure:"provider"`
	AccountID        string   `json:"account_id" mapstructure:"account_id"`
	Scopes           []string `json:"scopes,omitempty" mapstructure:"scopes"`
	LinkedAt         string   `json:"linked_at,omitempty" mapstructure:"linked_at"`
	HasDriveScope    bool     `json:"has_drive_scope,omitempty" mapstructure:"has_drive_scope"`
	HasOneDriveScope bool     `json:"has_onedrive_scope,omitempty" mapstructure:"has_onedrive_scope"`
}

// IsCloudProvider returns true if provider identifies a supported remote cloud storage provider.
func IsCloudProvider(provider string) bool {
	switch provider {
	case "gdrive", "onedrive", "dropbox", "s3", "azure":
		return true
	default:
		return false
	}
}

// LegacyDestinationID returns the deterministic destination ID synthesized from a legacy single-provider Config.
func LegacyDestinationID(provider string) string {
	return "legacy-" + provider
}

// DefaultCloudDestinationName returns a human-friendly default label for a cloud provider.
func DefaultCloudDestinationName(provider string) string {
	switch provider {
	case "gdrive":
		return "Google Drive"
	case "onedrive":
		return "Microsoft OneDrive"
	case "dropbox":
		return "Dropbox"
	case "s3":
		return "S3 Compatible"
	case "azure":
		return "Azure Storage"
	default:
		return provider
	}
}

// EffectiveCloudDestinations returns all configured remote cloud destinations.
// When CloudDestinations is empty and legacy single-provider fields are set, it synthesizes a migrated entry.
func (c Config) EffectiveCloudDestinations() []CloudDestination {
	if len(c.CloudDestinations) > 0 {
		out := make([]CloudDestination, len(c.CloudDestinations))
		copy(out, c.CloudDestinations)
		return out
	}
	if !IsCloudProvider(c.CloudProvider) {
		return nil
	}
	dest := CloudDestination{
		ID:          LegacyDestinationID(c.CloudProvider),
		Name:        DefaultCloudDestinationName(c.CloudProvider),
		Provider:    c.CloudProvider,
		Enabled:     true,
		SyncEnabled: true,
		Prefix:      c.CloudBackupPrefix,
	}
	switch c.CloudProvider {
	case "gdrive":
		dest.OAuthToken = c.GDriveToken
		dest.UseAccount = true
	case "onedrive":
		dest.OAuthToken = c.OneDriveToken
		dest.UseAccount = true
	case "dropbox":
		dest.OAuthToken = c.DropboxToken
	case "s3":
		s3Copy := c.S3Config
		dest.S3Config = &s3Copy
	case "azure":
		azCopy := c.AzureConfig
		dest.AzureConfig = &azCopy
	}
	return []CloudDestination{dest}
}

// EnabledCloudDestinations returns all remote destinations that are enabled.
func (c Config) EnabledCloudDestinations() []CloudDestination {
	var out []CloudDestination
	for _, d := range c.EffectiveCloudDestinations() {
		if d.Enabled && IsCloudProvider(d.Provider) {
			out = append(out, d)
		}
	}
	return out
}

// SyncEnabledDestinations returns all enabled remote destinations participating in automatic/multi-machine sync.
func (c Config) SyncEnabledDestinations() []CloudDestination {
	var out []CloudDestination
	for _, d := range c.EnabledCloudDestinations() {
		if d.SyncEnabled {
			out = append(out, d)
		}
	}
	return out
}

// HasEnabledCloudDestinations returns true if at least one remote cloud destination is enabled.
func (c Config) HasEnabledCloudDestinations() bool {
	return len(c.EnabledCloudDestinations()) > 0
}

// HasSyncCloudDestinations returns true if at least one remote cloud destination has sync enabled.
func (c Config) HasSyncCloudDestinations() bool {
	return len(c.SyncEnabledDestinations()) > 0
}

// FindCloudDestination looks up a destination by ID within EffectiveCloudDestinations.
func (c Config) FindCloudDestination(id string) (CloudDestination, int, bool) {
	for i, d := range c.EffectiveCloudDestinations() {
		if d.ID == id {
			return d, i, true
		}
	}
	return CloudDestination{}, -1, false
}

// SyncLegacyProviderField keeps legacy CloudProvider aligned with CloudDestinations for backward compatibility.
func (c *Config) SyncLegacyProviderField() {
	if c == nil {
		return
	}
	if len(c.CloudDestinations) == 0 {
		if !IsCloudProvider(c.CloudProvider) {
			c.CloudProvider = "local"
		}
		return
	}
	for _, d := range c.CloudDestinations {
		if d.Enabled && d.SyncEnabled && IsCloudProvider(d.Provider) {
			c.CloudProvider = d.Provider
			return
		}
	}
	for _, d := range c.CloudDestinations {
		if d.Enabled && IsCloudProvider(d.Provider) {
			c.CloudProvider = d.Provider
			return
		}
	}
	c.CloudProvider = "local"
}

// WidgetInstanceConfig represents a single widget's persisted state on a surface.
type WidgetInstanceConfig struct {
	ID       string                 `json:"id" mapstructure:"id"`
	Visible  bool                   `json:"visible" mapstructure:"visible"`
	Order    int                    `json:"order" mapstructure:"order"`
	Size     string                 `json:"size,omitempty" mapstructure:"size"` // "sm" (1 col), "md" (2 col), "lg" (3 col / full)
	Settings map[string]interface{} `json:"settings,omitempty" mapstructure:"settings"`
}

// WidgetSurfaceLayout stores the ordered widget configurations for a named UI surface (e.g. "dashboard", "backups").
type WidgetSurfaceLayout struct {
	Widgets []WidgetInstanceConfig `json:"widgets" mapstructure:"widgets"`
}

// IsServiceEnabled checks whether the given privacy service is enabled in this configuration.
func (c Config) IsServiceEnabled(id privacy.ServiceID) bool {
	return privacy.IsEnabled(c, id)
}

// IsAutoSyncEnabled returns true if automatic cloud sync is enabled (default true when unset).
func (c Config) IsAutoSyncEnabled() bool {
	if c.AutoSyncEnabled == nil {
		return true
	}
	return *c.AutoSyncEnabled
}

// GetSyncRetentionCount returns the rolling version history retention cap (default 15).
func (c Config) GetSyncRetentionCount() int {
	if c.SyncRetentionCount <= 0 {
		return 15
	}
	return c.SyncRetentionCount
}

// ShouldBackupSavedVariables returns whether SavedVariables are included in sync/backups (default true).
func (c Config) ShouldBackupSavedVariables() bool {
	if c.BackupIncludeSavedVariables == nil {
		return true
	}
	return *c.BackupIncludeSavedVariables
}

// ShouldBackupAddonList returns whether the installed addon manifest is included in sync/backups (default true).
func (c Config) ShouldBackupAddonList() bool {
	if c.BackupIncludeAddonList == nil {
		return true
	}
	return *c.BackupIncludeAddonList
}

// ShouldBackupProfiles returns whether loadout profiles & character assignments are included in sync/backups (default true).
func (c Config) ShouldBackupProfiles() bool {
	if c.BackupIncludeProfiles == nil {
		return true
	}
	return *c.BackupIncludeProfiles
}

// ShouldBackupPreferences returns whether app preferences & watchlists are included in sync/backups (default true).
func (c Config) ShouldBackupPreferences() bool {
	if c.BackupIncludePreferences == nil {
		return true
	}
	return *c.BackupIncludePreferences
}

// ShouldBackupSocialIdentity returns whether social identity credentials are included in sync/backups (default false).
func (c Config) ShouldBackupSocialIdentity() bool {
	return c.BackupIncludeSocialIdentity
}

// GetSocialDiscoverability returns the configured discoverability mode ("public", "friends_only", "private"),
// falling back to SocialPrivacyMode or "public" if unconfigured.
func (c Config) GetSocialDiscoverability() string {
	if c.SocialDiscoverability != "" {
		return c.SocialDiscoverability
	}
	if c.SocialPrivacyMode != "" {
		return c.SocialPrivacyMode
	}
	return "public"
}

// GetSocialSharingPrivacy returns the configured sharing privacy mode ("public", "friends_only", "private"),
// falling back to SocialPrivacyMode or "public" if unconfigured.
func (c Config) GetSocialSharingPrivacy() string {
	if c.SocialSharingPrivacy != "" {
		return c.SocialSharingPrivacy
	}
	if c.SocialPrivacyMode != "" {
		return c.SocialPrivacyMode
	}
	return "public"
}

// GetFeedbackMetadataMode returns the configured default feedback metadata mode
// ("standard", "version_only", or "none"), defaulting to "standard".
func (c Config) GetFeedbackMetadataMode() string {
	switch c.FeedbackMetadataMode {
	case "standard", "version_only", "none":
		return c.FeedbackMetadataMode
	default:
		return privacy.DefaultFeedbackMetadataMode
	}
}

// GetConfig retrieves the application configuration using Viper.
func (s *LocalStore) GetConfig() (Config, error) {
	viperMu.Lock()
	defer viperMu.Unlock()
	return s.getConfigLocked()
}

func (s *LocalStore) getConfigLocked() (Config, error) {
	viper.SetConfigFile(s.configPath)
	if err := viper.ReadInConfig(); err != nil {
		if _, ok := err.(viper.ConfigFileNotFoundError); ok || os.IsNotExist(err) {
			// fallback to return default struct if file missing, viper defaults handle the rest
			defaultCfg := Config{
				ActiveBackend:               "esoui",
				DefaultStartPage:            "dashboard",
				HasSeenDashboard:            false,
				AdvisorDataExport:           true,
				APIKeys:                     make(map[string]string),
				Contexts:                    make(map[string]Context),
				Version:                     "1.0",
				Theme:                       "system",
				Locale:                      "en",
				SocialPrivacyMode:           privacy.DefaultSocialPrivacyMode,
				SocialDiscoverability:       privacy.DefaultSocialDiscoverability,
				SocialSharingPrivacy:        privacy.DefaultSocialSharingPrivacy,
				FeedbackMetadataMode:        privacy.DefaultFeedbackMetadataMode,
				SuppressedPrompts:           make(map[string]bool),
				AcknowledgedPrivacyServices: privacy.AllAcknowledgedMap(),
				CompletedOnboarding:         make(map[string]string),
				WidgetLayouts:               make(map[string]WidgetSurfaceLayout),
				MCPHTTPPort:                 48321,
				CharactersAutoPortrait:      true,
				CharacterTags:               make(map[string]domain.CharacterTags),
				AddonTags:                   make(map[string][]string),
				CharacterAutoSwitch: domain.CharacterAutoSwitchConfig{
					Enabled:  false,
					Mappings: make(map[string]string),
				},
			}
			privacy.ApplyStructDefaults(&defaultCfg)
			return defaultCfg, nil
		}
	}

	viper.SetDefault("active_backend", "esoui")
	viper.SetDefault("version", "1.0")
	viper.SetDefault("theme", "system")
	viper.SetDefault("locale", "en")
	viper.SetDefault("default_start_page", "dashboard")
	viper.SetDefault("has_seen_dashboard", false)
	viper.SetDefault("mcp_http_enabled", false)
	viper.SetDefault("mcp_http_port", 48321)
	viper.SetDefault("mcp_http_token", "")
	viper.SetDefault("mcp_allow_writes", false)
	viper.SetDefault("characters_auto_portrait", true)
	viper.SetDefault("advisor_data_export", true)
	privacy.ApplyDefaults(nil)

	var config Config

	// Viper reads from the config file and applies env/flag overrides
	if err := viper.Unmarshal(&config); err != nil {
		return Config{}, err
	}

	if config.APIKeys == nil {
		config.APIKeys = make(map[string]string)
	}
	if config.ProfileLinks == nil {
		config.ProfileLinks = make(map[string]string)
	}
	if config.SuppressedPrompts == nil {
		config.SuppressedPrompts = make(map[string]bool)
	}
	if config.AcknowledgedPrivacyServices == nil {
		config.AcknowledgedPrivacyServices = make(map[string]bool)
	}
	if config.CompletedOnboarding == nil {
		config.CompletedOnboarding = make(map[string]string)
	}
	if config.WidgetLayouts == nil {
		config.WidgetLayouts = make(map[string]WidgetSurfaceLayout)
	}
	if config.CharacterTags == nil {
		config.CharacterTags = make(map[string]domain.CharacterTags)
	}
	if config.AddonTags == nil {
		config.AddonTags = make(map[string][]string)
	}
	if config.CharacterAutoSwitch.Mappings == nil {
		config.CharacterAutoSwitch.Mappings = make(map[string]string)
	}
	if config.LastSyncedRevision == nil {
		config.LastSyncedRevision = make(map[string]int64)
	}
	if config.LastSyncedHash == nil {
		config.LastSyncedHash = make(map[string]string)
	}
	if config.LastSyncedAt == nil {
		config.LastSyncedAt = make(map[string]string)
	}

	// Restore map fields directly from the config file because Viper forcibly lowercases all map keys during Unmarshal.
	if rawBytes, readErr := os.ReadFile(s.configPath); readErr == nil {
		var rawCfg struct {
			ProfileLinks        map[string]string                `json:"profile_links"`
			Contexts            map[string]Context               `json:"contexts"`
			APIKeys             map[string]string                `json:"api_keys"`
			CharacterTags       map[string]domain.CharacterTags  `json:"character_tags"`
			AddonTags           map[string][]string              `json:"addon_tags"`
			CharacterAutoSwitch domain.CharacterAutoSwitchConfig `json:"character_auto_switch"`
			LastSyncedRevision  map[string]int64                 `json:"last_synced_revision"`
			LastSyncedHash      map[string]string                `json:"last_synced_hash"`
			LastSyncedAt        map[string]string                `json:"last_synced_at"`
			CloudDestinations   []CloudDestination               `json:"cloud_destinations"`
		}
		if jsonErr := json.Unmarshal(rawBytes, &rawCfg); jsonErr == nil {
			if rawCfg.ProfileLinks != nil {
				config.ProfileLinks = rawCfg.ProfileLinks
			}
			if rawCfg.Contexts != nil {
				config.Contexts = rawCfg.Contexts
			}
			if rawCfg.APIKeys != nil {
				config.APIKeys = rawCfg.APIKeys
			}
			if rawCfg.CharacterTags != nil {
				config.CharacterTags = rawCfg.CharacterTags
			}
			if rawCfg.AddonTags != nil {
				config.AddonTags = rawCfg.AddonTags
			}
			if rawCfg.CharacterAutoSwitch.Mappings != nil {
				config.CharacterAutoSwitch.Mappings = rawCfg.CharacterAutoSwitch.Mappings
			}
			if rawCfg.LastSyncedRevision != nil {
				config.LastSyncedRevision = rawCfg.LastSyncedRevision
			}
			if rawCfg.LastSyncedHash != nil {
				config.LastSyncedHash = rawCfg.LastSyncedHash
			}
			if rawCfg.LastSyncedAt != nil {
				config.LastSyncedAt = rawCfg.LastSyncedAt
			}
			if rawCfg.CloudDestinations != nil {
				config.CloudDestinations = rawCfg.CloudDestinations
			}
		}
	}

	if config.Contexts == nil {
		config.Contexts = make(map[string]Context)
	} else {
		// Restore the original casing of the map keys using ctx.Name,
		// because Viper forcibly lowercases all map keys during Unmarshal.
		fixedContexts := make(map[string]Context)
		for _, ctx := range config.Contexts {
			if ctx.Name != "" {
				fixedContexts[ctx.Name] = ctx
			}
		}
		config.Contexts = fixedContexts
	}

	// Migrate old AddonPath to a Default context if contexts are empty
	if len(config.Contexts) == 0 && config.AddonPath != "" {
		config.Contexts["Live"] = Context{
			Name:               "Live",
			AddonPath:          config.AddonPath,
			SavedVariablesPath: config.SavedVariablesPath,
		}
		config.DefaultContext = "Live"
	}

	if config.Theme == "" {
		config.Theme = "system"
	}
	if config.Locale == "" {
		config.Locale = "en"
	}
	if config.QueueConcurrentDownloads <= 0 {
		config.QueueConcurrentDownloads = 3
	}
	if config.QueueConcurrentUpdateChecks <= 0 {
		config.QueueConcurrentUpdateChecks = 3
	}
	if config.QueueConcurrentAutoLinks <= 0 {
		config.QueueConcurrentAutoLinks = 3
	}
	if config.QueueUpdateCheckDelayMs <= 0 {
		config.QueueUpdateCheckDelayMs = 1000 // 1 second delay by default
	}
	if config.CatalogCacheTTL <= 0 {
		config.CatalogCacheTTL = 3600 // 1 hour by default
	}
	if config.MCPHTTPPort <= 0 {
		config.MCPHTTPPort = 48321
	}

	// Populate deprecated fields with the active context for backwards compatibility
	activeCtx := s.activeContext
	if activeCtx == "" {
		activeCtx = config.DefaultContext
	}
	if ctx, ok := config.Contexts[activeCtx]; ok {
		config.AddonPath = ctx.AddonPath
		config.SavedVariablesPath = ctx.SavedVariablesPath
	}

	return config, nil
}

// SaveConfig persists the application configuration.
func (s *LocalStore) SaveConfig(cfg Config) error {
	viperMu.Lock()
	defer viperMu.Unlock()
	return s.saveConfigLocked(cfg)
}

func (s *LocalStore) saveConfigLocked(cfg Config) error {
	if cfg.APIKeys == nil {
		cfg.APIKeys = make(map[string]string)
	}
	if cfg.SuppressedPrompts == nil {
		cfg.SuppressedPrompts = make(map[string]bool)
	}

	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}

	// Write directly to file with user-only permissions (0600) to protect sensitive credentials (e.g. social_token), then tell Viper to re-read it
	err = os.WriteFile(s.configPath, data, 0600)
	if err == nil {
		viper.SetConfigFile(s.configPath)
		_ = viper.ReadInConfig() // refresh viper state
	}
	return err
}
