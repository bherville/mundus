package privacy

import "github.com/spf13/viper"

// ServiceID identifies a controlled external or network service.
type ServiceID string

const (
	ServiceShareShortener ServiceID = "share_shortener"
	ServiceAppUpdates     ServiceID = "app_updates"
	ServiceAddonUpdates   ServiceID = "addon_updates"
	ServiceRemoteMedia    ServiceID = "remote_media"
	ServiceSocialSharing  ServiceID = "social_sharing"
	ServiceWeeklyVendors  ServiceID = "weekly_vendors"
	ServiceFeedback       ServiceID = "feedback"
	ServiceMundusAccount  ServiceID = "mundus_account"
	ServiceCloudBackups   ServiceID = "cloud_backups"
)

// ServiceCategory groups related external services.
type ServiceCategory string

const (
	CategorySharing ServiceCategory = "sharing"
	CategoryNetwork ServiceCategory = "network"
	CategoryMedia   ServiceCategory = "media"
	CategorySocial  ServiceCategory = "social"
	CategoryAccount ServiceCategory = "account"
)

// ServiceDefinition provides declarative metadata for a privacy-controlled service.
type ServiceDefinition struct {
	ID          ServiceID       `json:"id"`
	ConfigKey   string          `json:"config_key"`
	Category    ServiceCategory `json:"category"`
	DefaultBool bool            `json:"default_bool"`
	Endpoints   []string        `json:"endpoints"`
	TitleKey    string          `json:"title_key"`
	DescKey     string          `json:"desc_key"`
}

const (
	ConfigKeySocialPrivacyMode     = "social_privacy_mode"
	DefaultSocialPrivacyMode       = "public"
	ConfigKeySocialDiscoverability = "social_discoverability"
	DefaultSocialDiscoverability   = "public"
	ConfigKeySocialSharingPrivacy  = "social_sharing_privacy"
	DefaultSocialSharingPrivacy    = "public"
	ConfigKeyFeedbackMetadataMode  = "feedback_metadata_mode"
	DefaultFeedbackMetadataMode    = "standard"
)

// allRegisteredServices defines the canonical list of privacy-governed services.
var allRegisteredServices = []ServiceDefinition{
	{
		ID:          ServiceShareShortener,
		ConfigKey:   "share_shortener_enabled",
		Category:    CategorySharing,
		DefaultBool: true,
		Endpoints:   []string{"https://apps.bherville.com/mundus/s/*"},
		TitleKey:    "settings.privacy.shortenerTitle",
		DescKey:     "settings.privacy.shortenerDesc",
	},
	{
		ID:          ServiceAppUpdates,
		ConfigKey:   "auto_check_updates",
		Category:    CategoryNetwork,
		DefaultBool: true,
		Endpoints: []string{
			"https://api.github.com/repos/bherville/mundus/releases",
			"https://*.backblazeb2.com/*",
		},
		TitleKey: "settings.privacy.appUpdatesTitle",
		DescKey:  "settings.privacy.appUpdatesDesc",
	},
	{
		ID:          ServiceAddonUpdates,
		ConfigKey:   "auto_check_addon_updates",
		Category:    CategoryNetwork,
		DefaultBool: true,
		Endpoints: []string{
			"https://api.esoui.com/*",
			"https://apps.bherville.com/mundus/catalog/*",
			"https://apps.bherville.com/mundus-addons/*",
		},
		TitleKey: "settings.privacy.addonUpdatesTitle",
		DescKey:  "settings.privacy.addonUpdatesDesc",
	},
	{
		ID:          ServiceRemoteMedia,
		ConfigKey:   "load_remote_media",
		Category:    CategoryMedia,
		DefaultBool: true,
		Endpoints: []string{
			"https://cdn.esoui.com/*",
			"https://*.mmoui.com/*",
			"https://eso-hub.com/storage/icons/*",
		},
		TitleKey: "settings.privacy.remoteMediaTitle",
		DescKey:  "settings.privacy.remoteMediaDesc",
	},
	{
		ID:          ServiceSocialSharing,
		ConfigKey:   "social_enabled",
		Category:    CategorySocial,
		DefaultBool: true,
		Endpoints: []string{
			"https://apps.bherville.com/mundus/api/*",
			"https://apps.bherville.com/mundus/api/v1/users/recover/*",
			"https://apps.bherville.com/mundus/api/v1/users/verify-email/*",
		},
		TitleKey: "settings.privacy.socialSharingTitle",
		DescKey:  "settings.privacy.socialSharingDesc",
	},
	{
		ID:          ServiceWeeklyVendors,
		ConfigKey:   "weekly_vendors_enabled",
		Category:    CategoryNetwork,
		DefaultBool: true,
		Endpoints: []string{
			"https://apps.bherville.com/mundus/vendors/*",
			"https://apps.bherville.com/mundus/api/v1/vendors/*",
			"https://esohelper.com/*",
			"https://benevolentbowd.ca/*",
		},
		TitleKey: "settings.privacy.weeklyVendorsTitle",
		DescKey:  "settings.privacy.weeklyVendorsDesc",
	},
	{
		ID:          ServiceFeedback,
		ConfigKey:   "feedback_enabled",
		Category:    CategoryNetwork,
		DefaultBool: true,
		Endpoints: []string{
			"https://apps.bherville.com/mundus/api/v1/feedback",
		},
		TitleKey: "settings.privacy.feedbackTitle",
		DescKey:  "settings.privacy.feedbackDesc",
	},
	{
		ID:          ServiceMundusAccount,
		ConfigKey:   "mundus_account_enabled",
		Category:    CategoryAccount,
		DefaultBool: true,
		Endpoints: []string{
			"https://apps.bherville.com/mundus/api/auth/*",
			"https://apps.bherville.com/mundus/api/v1/account/*",
		},
		TitleKey: "settings.privacy.mundusAccountTitle",
		DescKey:  "settings.privacy.mundusAccountDesc",
	},
	{
		ID:          ServiceCloudBackups,
		ConfigKey:   "cloud_backups_enabled",
		Category:    CategorySharing,
		DefaultBool: true,
		Endpoints: []string{
			"https://www.googleapis.com/drive/v3/*",
			"https://www.googleapis.com/upload/drive/v3/*",
			"https://oauth2.googleapis.com/*",
			"https://accounts.google.com/o/oauth2/*",
			"https://graph.microsoft.com/v1.0/me/drive/*",
			"https://login.microsoftonline.com/*",
			"https://api.dropboxapi.com/*",
			"https://content.dropboxapi.com/*",
			"https://www.dropbox.com/oauth2/*",
			"https://*.blob.core.windows.net/*",
			"https://*.amazonaws.com/*",
		},
		TitleKey: "settings.privacy.cloudBackupsTitle",
		DescKey:  "settings.privacy.cloudBackupsDesc",
	},
}

// AllServices returns a copy of all registered service definitions.
func AllServices() []ServiceDefinition {
	services := make([]ServiceDefinition, len(allRegisteredServices))
	copy(services, allRegisteredServices)
	return services
}

// AllAcknowledgedMap returns a map of all registered service IDs marked as acknowledged.
func AllAcknowledgedMap() map[string]bool {
	m := make(map[string]bool)
	for _, s := range allRegisteredServices {
		m[string(s.ID)] = true
	}
	return m
}

// UnacknowledgedServices returns all registered services that have not been acknowledged.
func UnacknowledgedServices(acknowledged map[string]bool) []ServiceDefinition {
	var unack []ServiceDefinition
	for _, s := range allRegisteredServices {
		if acknowledged == nil || !acknowledged[string(s.ID)] {
			unack = append(unack, s)
		}
	}
	return unack
}

// GetService looks up a service definition by ID.
func GetService(id ServiceID) (ServiceDefinition, bool) {
	for _, s := range allRegisteredServices {
		if s.ID == id {
			return s, true
		}
	}
	return ServiceDefinition{}, false
}

// ApplyDefaults sets the default configuration values for all privacy services in Viper.
func ApplyDefaults(v *viper.Viper) {
	if v == nil {
		for _, s := range allRegisteredServices {
			viper.SetDefault(s.ConfigKey, s.DefaultBool)
		}
		viper.SetDefault(ConfigKeySocialPrivacyMode, DefaultSocialPrivacyMode)
		viper.SetDefault(ConfigKeySocialDiscoverability, DefaultSocialDiscoverability)
		viper.SetDefault(ConfigKeySocialSharingPrivacy, DefaultSocialSharingPrivacy)
		viper.SetDefault(ConfigKeyFeedbackMetadataMode, DefaultFeedbackMetadataMode)
		return
	}

	for _, s := range allRegisteredServices {
		v.SetDefault(s.ConfigKey, s.DefaultBool)
	}
	v.SetDefault(ConfigKeySocialPrivacyMode, DefaultSocialPrivacyMode)
	v.SetDefault(ConfigKeySocialDiscoverability, DefaultSocialDiscoverability)
	v.SetDefault(ConfigKeySocialSharingPrivacy, DefaultSocialSharingPrivacy)
	v.SetDefault(ConfigKeyFeedbackMetadataMode, DefaultFeedbackMetadataMode)
}
