package main

import (
	"context"
	"crypto/rand"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	goruntime "runtime"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/pkg/browser"

	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/runtime"

	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/backup"
	"gitlab.com/bherville/mundus/libs/core/characters"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/export"
	"gitlab.com/bherville/mundus/libs/core/feedback"
	importaddon "gitlab.com/bherville/mundus/libs/core/import"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/mcp"
	"gitlab.com/bherville/mundus/libs/core/notify"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/protocol"
	"gitlab.com/bherville/mundus/libs/core/provider/catalog"
	"gitlab.com/bherville/mundus/libs/core/provider/composite"
	"gitlab.com/bherville/mundus/libs/core/provider/esoui"
	"gitlab.com/bherville/mundus/libs/core/provider/mundus"
	"gitlab.com/bherville/mundus/libs/core/queue"
	"gitlab.com/bherville/mundus/libs/core/share"
	"gitlab.com/bherville/mundus/libs/core/social"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/core/vendors"
	"gitlab.com/bherville/mundus/libs/esovendors"
)

// App is the Go entry point for the Wails desktop host.
type App struct {
	mu         sync.RWMutex
	ctx        context.Context
	addonm     *manager.AddonManager
	backupm    *backup.Manager
	profilem   *profile.Manager
	storer     store.LocalStorer
	queuem            *queue.Manager
	accountc          *account.Client
	accountAuthMu     sync.Mutex
	accountAuthCancel context.CancelFunc
	accountAuthSeq    uint64
	openURLFunc       func(string) error
	socialc     *social.Client
	socials    *social.StreamManager
	vendorm    *vendors.Manager
	mcpHTTP    *mcp.HTTPServer
	mcpLastErr string
	charm             *characters.Manager
	feedbackc         *feedback.Client
	initialURI        string
	syncDebounceMu    sync.Mutex
	syncDebounceTimer *time.Timer
}

func (a *App) getAddonManager() *manager.AddonManager {
	a.mu.RLock()
	defer a.mu.RUnlock()
	return a.addonm
}

func (a *App) setAddonManager(m *manager.AddonManager) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.addonm = m
}

// NewApp creates a new App instance.
func NewApp(initialURI string) *App {
	return &App{
		initialURI: initialURI,
	}
}

// GetInitialURI returns the URI that launched the application, if any.
func (a *App) GetInitialURI() string {
	return a.initialURI
}

// onSecondInstanceLaunch is called when a second instance of the application is launched.
func (a *App) onSecondInstanceLaunch(data options.SecondInstanceData) {
	logger.Info(fmt.Sprintf("Second instance launched with args: %v", data.Args))
	if a.ctx != nil {
		runtime.WindowUnminimise(a.ctx)
		runtime.WindowShow(a.ctx)
		runtime.WindowSetAlwaysOnTop(a.ctx, true)
		runtime.WindowSetAlwaysOnTop(a.ctx, false)
	}
	for _, arg := range data.Args {
		cleanArg := strings.Trim(strings.TrimSpace(arg), `"'`)
		lower := strings.ToLower(cleanArg)
		if strings.HasPrefix(lower, "mundus://") ||
			strings.HasPrefix(lower, "mundus:") ||
			strings.HasPrefix(lower, "http://") ||
			strings.HasPrefix(lower, "https://") {
			logger.Infof("Forwarding mundus URI to frontend: %s", cleanArg)
			runtime.EventsEmit(a.ctx, "mundus-uri", cleanArg)
			break
		}
	}
}

// handleUrlOpen handles URLs dispatched by macOS LaunchServices or OS deep link handlers.
func (a *App) handleUrlOpen(url string) {
	logger.Infof("OS URL opened: %s", url)
	if a.ctx != nil {
		runtime.WindowUnminimise(a.ctx)
		runtime.WindowShow(a.ctx)
		runtime.WindowSetAlwaysOnTop(a.ctx, true)
		runtime.WindowSetAlwaysOnTop(a.ctx, false)
		runtime.EventsEmit(a.ctx, "mundus-uri", url)
	} else if a.initialURI == "" {
		a.initialURI = url
	}
}

// startup is called when the app starts.
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	logger.Info("Starting application. Wails context initialized.")

	// Register custom protocol handler pointing to this executable
	if exePath, err := os.Executable(); err == nil {
		if err := protocol.Register(exePath); err != nil {
			logger.Warn("Failed to register URL protocol scheme: " + err.Error())
		} else {
			logger.Info("Successfully registered URL protocol scheme")
		}
	} else {
		logger.Warn("Failed to get executable path for protocol registration: " + err.Error())
	}

	// Initialize local storage
	localStorage, err := store.NewLocalStore()
	if err != nil {
		runtime.EventsEmit(ctx, "app-error", "Failed to initialize local store: "+err.Error())
		return
	}
	a.storer = localStorage

	if cfg, err := a.storer.GetConfig(); err == nil {
		if cfg.WindowWidth > 0 && cfg.WindowHeight > 0 {
			runtime.WindowSetSize(ctx, cfg.WindowWidth, cfg.WindowHeight)
		}
		if cfg.WindowPosX != 0 || cfg.WindowPosY != 0 {
			runtime.WindowSetPosition(ctx, cfg.WindowPosX, cfg.WindowPosY)
		}
		if cfg.WindowMaximized {
			runtime.WindowMaximise(ctx)
		}
	}

	// Initialize provider and manager
	logger.Info("Initializing providers and addon manager...")
	var ttl time.Duration = 1 * time.Hour
	if cfg, err := a.storer.GetConfig(); err == nil {
		ttl = time.Duration(cfg.CatalogCacheTTL) * time.Second
	}
	provider := catalog.New(composite.New(esoui.NewESOUIProvider(), a.newMundusProvider()), ttl)
	addonm := manager.New(provider, a.storer)
	addonm.SetEventCallback(func(eventName string, data interface{}) {
		runtime.EventsEmit(ctx, eventName, data)
	})
	a.setAddonManager(addonm)

	// Initialize Mundus Account client before backup manager
	if cfg, err := a.storer.GetConfig(); err == nil {
		a.accountc = account.NewClient(cfg.AccountSessionToken)
		a.accountc.SetOnUnauthorized(a.handleAccountSessionRevoked)
		a.accountc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, a.storer, privacy.ServiceMundusAccount))
	}

	// Initialize backup manager
	a.backupm = backup.NewManager(a.storer)
	a.backupm.SetAccountClient(a.getAccountClient())

	// Initialize profile manager
	a.profilem = profile.NewManager(a.storer)
	a.vendorm = vendors.NewManager(a.storer)
	a.feedbackc = feedback.NewClient()
	a.feedbackc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, a.storer, privacy.ServiceFeedback))

	if charm, err := characters.NewManager(a.storer, ""); err == nil {
		a.mu.Lock()
		a.charm = charm
		a.mu.Unlock()
		charm.StartWatcher(ctx, func(charKey string) {
			runtime.EventsEmit(ctx, "character-portrait-updated", charKey)
		})
		charm.StartSavedVarsWatcher(ctx, func() {
			runtime.EventsEmit(ctx, "characters-data-updated", nil)
		})
	} else {
		logger.Warnf("Failed to initialize character manager: %v", err)
	}

	// Initialize queue manager
	a.queuem = queue.NewManager()
	a.queuem.OnTaskFinished = func(task *queue.Task) {
		if task.Status == queue.StatusCompleted {
			switch task.Type {
			case queue.TypeDownload, queue.TypeImportAddons, queue.TypeRemove, queue.TypeReinstall, queue.TypeSaveProfile, queue.TypeApplyProfile, queue.TypeDeleteProfile:
				a.scheduleDebouncedAutoSync()
			}
		}
		cfg, err := a.storer.GetConfig()
		if err == nil && cfg.EnableNotifications {
			var title, message string
			if task.Status == queue.StatusCompleted {
				title = "Task Completed"
				message = task.Name
			} else if task.Status == queue.StatusFailed {
				title = "Task Failed"
				message = fmt.Sprintf("%s: %s", task.Name, task.Error)
			} else {
				return
			}
			_ = notify.Send(title, message)
		}
	}
	if cfg, err := a.storer.GetConfig(); err == nil {
		a.queuem.SetDownloadConcurrency(cfg.QueueConcurrentDownloads)

		// Initialize Social client & real-time notification stream if configured
		a.socialc = social.NewClient(cfg.SocialToken)
		a.socialc.SetTokenProvider(a.resolveSocialToken)
		a.socialc.SetOnUnauthorized(a.handleSocialAccountRevoked)
		if a.storer != nil {
			a.socialc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, a.storer, privacy.ServiceSocialSharing))
		}
		if privacy.IsEnabled(cfg, privacy.ServiceSocialSharing) && a.resolveSocialToken() != "" {
			a.startSocialStream(cfg)
		}

		if cfg.MCPHTTPEnabled {
			if cfg.MCPAuthToken == "" {
				if tok, tokErr := generateMCPToken(); tokErr == nil {
					cfg.MCPAuthToken = tok
					_ = a.storer.SaveConfig(cfg)
				}
			}
			a.syncMCPServer(cfg)
		}

		if cfg.SetupComplete && cfg.IsAutoSyncEnabled() && cfg.HasSyncCloudDestinations() && privacy.IsEnabled(cfg, privacy.ServiceCloudBackups) {
			go a.runAutoSync("auto")
		}
	}
	a.queuem.Start(ctx)
}

// beforeClose is called right before the window closes.
func (a *App) beforeClose(ctx context.Context) bool {
	a.stopMCPServer()
	if a.socials != nil {
		a.socials.Stop()
	}
	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil {
			width, height := runtime.WindowGetSize(ctx)
			x, y := runtime.WindowGetPosition(ctx)
			maximized := runtime.WindowIsMaximised(ctx)
			cfg.WindowWidth = width
			cfg.WindowHeight = height
			cfg.WindowPosX = x
			cfg.WindowPosY = y
			cfg.WindowMaximized = maximized
			a.storer.SaveConfig(cfg)
		}
	}
	return false // Don't prevent closing
}

// shutdown is called when the app shuts down.
func (a *App) shutdown(ctx context.Context) {
	logger.Info("Application shutting down...")
}

// === Wails-Exposed Methods ===

//go:embed wails.json
var wailsJSON []byte

//go:embed CHANGELOG.md
var desktopChangelog string

// GetAppChangelog returns the bundled desktop changelog markdown
func (a *App) GetAppChangelog() (string, error) {
	return desktopChangelog, nil
}

// GetVersion returns the application version from the embedded wails.json
func (a *App) GetVersion() string {
	var config struct {
		Info struct {
			ProductVersion string `json:"productVersion"`
		} `json:"info"`
	}
	if err := json.Unmarshal(wailsJSON, &config); err == nil && config.Info.ProductVersion != "" {
		return config.Info.ProductVersion
	}
	return "dev"
}

// GetSettings returns the current application configuration.
func (a *App) GetSettings() (store.Config, error) {
	if a.storer == nil {
		return store.Config{}, fmt.Errorf("store not initialized")
	}
	return a.storer.GetConfig()
}

// SaveSettings persists the application configuration.
func (a *App) SaveSettings(cfg store.Config) error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}

	prevCfg, prevErr := a.storer.GetConfig()
	if prevErr == nil {
		// Preserve backend-managed fields modified via dedicated RPCs/CLI so
		// stale frontend Config snapshots cannot clobber them on settings saves.
		cfg.CustomAccounts = prevCfg.CustomAccounts
		cfg.HiddenScopes = prevCfg.HiddenScopes
		cfg.ProfileLinks = prevCfg.ProfileLinks
		cfg.CharacterTags = prevCfg.CharacterTags
		cfg.AddonTags = prevCfg.AddonTags
		cfg.CharacterAutoSwitch = prevCfg.CharacterAutoSwitch
		cfg.VendorWatchlist = prevCfg.VendorWatchlist
		cfg.ManualOwnedItems = prevCfg.ManualOwnedItems
		cfg.NotifiedVendorRotations = prevCfg.NotifiedVendorRotations
		cfg.FollowedAuthors = prevCfg.FollowedAuthors
		cfg.AuthorLinks = prevCfg.AuthorLinks
		cfg.LastUpdateCheck = prevCfg.LastUpdateCheck

		// Preserve backend-managed MCP Bearer token so stale frontend snapshots cannot wipe or overwrite it.
		cfg.MCPAuthToken = prevCfg.MCPAuthToken

		// Preserve backend-managed sync & vault encryption fields so stale frontend snapshots cannot wipe them.
		cfg.LastSyncedRevision = prevCfg.LastSyncedRevision
		cfg.LastSyncedHash = prevCfg.LastSyncedHash
		cfg.LastSyncedAt = prevCfg.LastSyncedAt
		cfg.SyncDeviceID = prevCfg.SyncDeviceID
		cfg.SyncDeviceName = prevCfg.SyncDeviceName
		cfg.BackupVaultKey = prevCfg.BackupVaultKey
		cfg.BackupEnvelopeHeader = prevCfg.BackupEnvelopeHeader
		if cfg.GDriveToken == "" {
			cfg.GDriveToken = prevCfg.GDriveToken
		}
		if cfg.OneDriveToken == "" {
			cfg.OneDriveToken = prevCfg.OneDriveToken
		}
		if cfg.DropboxToken == "" {
			cfg.DropboxToken = prevCfg.DropboxToken
		}
		if len(cfg.CloudDestinations) > 0 && len(prevCfg.CloudDestinations) > 0 {
			prevTokens := make(map[string]string, len(prevCfg.CloudDestinations))
			for _, d := range prevCfg.CloudDestinations {
				if d.ID != "" && d.OAuthToken != "" {
					prevTokens[d.ID] = d.OAuthToken
				}
			}
			for i := range cfg.CloudDestinations {
				if cfg.CloudDestinations[i].OAuthToken == "" {
					if tok, ok := prevTokens[cfg.CloudDestinations[i].ID]; ok {
						cfg.CloudDestinations[i].OAuthToken = tok
					}
				}
			}
		} else if cfg.CloudDestinations == nil && len(prevCfg.CloudDestinations) > 0 {
			cfg.CloudDestinations = prevCfg.CloudDestinations
		}
	}
	cfg.SyncLegacyProviderField()
	if cfg.MCPHTTPPort <= 0 {
		cfg.MCPHTTPPort = 48321
	}
	if cfg.MCPHTTPEnabled && strings.TrimSpace(cfg.MCPAuthToken) == "" {
		tok, err := generateMCPToken()
		if err != nil {
			return fmt.Errorf("failed to generate MCP auth token: %w", err)
		}
		cfg.MCPAuthToken = tok
	}

	if err := a.storer.SaveConfig(cfg); err != nil {
		return err
	}

	a.syncMCPServer(cfg)

	// Re-initialize provider and manager if not yet initialized or if catalog cache TTL changed
	if a.getAddonManager() == nil || (prevErr == nil && prevCfg.CatalogCacheTTL != cfg.CatalogCacheTTL) {
		ttl := time.Duration(cfg.CatalogCacheTTL) * time.Second
		if ttl <= 0 {
			ttl = 1 * time.Hour
		}
		provider := catalog.New(composite.New(esoui.NewESOUIProvider(), a.newMundusProvider()), ttl)
		addonm := manager.New(provider, a.storer)
		addonm.SetEventCallback(func(eventName string, data interface{}) {
			runtime.EventsEmit(a.ctx, eventName, data)
		})
		a.setAddonManager(addonm)
	}

	if a.queuem != nil {
		a.queuem.SetDownloadConcurrency(cfg.QueueConcurrentDownloads)
	}

	// Trigger registered lifecycle callbacks for privacy service state transitions
	if prevErr == nil {
		a.handlePrivacyServiceLifecycle(prevCfg, cfg)
	} else if cfg.IsServiceEnabled(privacy.ServiceSocialSharing) && cfg.SocialToken != "" {
		a.startSocialStream(cfg)
	}

	return nil
}

// handlePrivacyServiceLifecycle triggers registered lifecycle callbacks when privacy service states change.
func (a *App) handlePrivacyServiceLifecycle(prevCfg, newCfg store.Config) {
	for _, svc := range privacy.AllServices() {
		wasEnabled := prevCfg.IsServiceEnabled(svc.ID)
		nowEnabled := newCfg.IsServiceEnabled(svc.ID)

		if wasEnabled && !nowEnabled {
			a.onPrivacyServiceDisabled(svc.ID, newCfg)
		} else if !wasEnabled && nowEnabled {
			a.onPrivacyServiceEnabled(svc.ID, newCfg)
		}
	}

	// Also handle token revocation/assignment for social when service remains enabled
	if newCfg.IsServiceEnabled(privacy.ServiceSocialSharing) {
		a.mu.Lock()
		if newCfg.SocialToken == "" && a.socials != nil {
			a.socials.Stop()
			a.socials = nil
			a.mu.Unlock()
		} else if newCfg.SocialToken != "" && a.socials == nil {
			a.mu.Unlock()
			a.startSocialStream(newCfg)
		} else {
			a.mu.Unlock()
		}
	}
}

func (a *App) onPrivacyServiceDisabled(id privacy.ServiceID, cfg store.Config) {
	switch id {
	case privacy.ServiceSocialSharing:
		a.mu.Lock()
		if a.socials != nil {
			a.socials.Stop()
			a.socials = nil
		}
		a.mu.Unlock()
	case privacy.ServiceMundusAccount:
		a.mu.Lock()
		if a.accountc != nil {
			a.accountc.SetToken("")
		}
		a.mu.Unlock()
	}
}

func (a *App) onPrivacyServiceEnabled(id privacy.ServiceID, cfg store.Config) {
	switch id {
	case privacy.ServiceSocialSharing:
		if a.resolveSocialToken() != "" {
			a.startSocialStream(cfg)
		}
	case privacy.ServiceMundusAccount:
		a.mu.Lock()
		if a.accountc != nil && cfg.AccountSessionToken != "" {
			a.accountc.SetToken(cfg.AccountSessionToken)
		}
		a.mu.Unlock()
	}
}

func (a *App) handleSocialStreamEvent(event social.StreamEvent) {
	if event.Type == "account:deleted" {
		a.handleSocialAccountRevoked()
		return
	}

	runtime.EventsEmit(a.ctx, "social-event", event)

	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil && cfg.EnableNotifications {
			switch event.Type {
			case "share:received":
				if event.Notification != nil {
					_ = notify.Send("New Addon Shared!", fmt.Sprintf("@%s shared an addon with you", event.Notification.SenderHandle))
				}
			case "friend:request":
				senderHandle := "Someone"
				if event.Sender != nil && event.Sender.Handle != "" {
					senderHandle = "@" + event.Sender.Handle
				}
				_ = notify.Send("New Friend Request", fmt.Sprintf("%s sent you a friend request", senderHandle))
			case "friend:accepted":
				senderHandle := "Someone"
				if event.Sender != nil && event.Sender.Handle != "" {
					senderHandle = "@" + event.Sender.Handle
				}
				_ = notify.Send("Friend Request Accepted", fmt.Sprintf("%s accepted your friend request", senderHandle))
			}
		}
	}
}

// handleSocialAccountRevoked handles real-time account deletion or token revocation from the server.
func (a *App) handleSocialAccountRevoked() {
	a.mu.Lock()
	if a.socials != nil {
		a.socials.Stop()
		a.socials = nil
	}
	if a.socialc != nil {
		a.socialc.SetToken("")
	}
	a.mu.Unlock()

	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil {
			cfg.SocialUserID = ""
			cfg.SocialHandle = ""
			cfg.SocialDisplayName = ""
			cfg.SocialEmail = ""
			cfg.SocialToken = ""
			cfg.SocialProfileResetNotice = true
			if cfg.SuppressedPrompts != nil {
				delete(cfg.SuppressedPrompts, "social_onboarding")
			}
			_ = a.storer.SaveConfig(cfg)
		}
	}

	runtime.EventsEmit(a.ctx, "social-event", social.StreamEvent{
		Type: "account:deleted",
	})
}

func (a *App) startSocialStream(cfg store.Config) {
	token := cfg.SocialToken
	if token == "" && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
		token = cfg.AccountSessionToken
	}
	if token == "" {
		return
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.socials != nil {
		a.socials.Stop()
	}
	a.socials = social.NewStreamManager(token, a.handleSocialStreamEvent)
	a.socials.Start()
}

// GetActiveContext returns the name of the active context.
func (a *App) GetActiveContext() string {
	if a.storer == nil {
		return ""
	}
	return a.storer.GetActiveContext()
}

// SetActiveContext changes the active context and emits an event to refresh.
func (a *App) SetActiveContext(name string) error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	if err := a.storer.SetActiveContext(name); err != nil {
		return err
	}

	// Re-initialize provider and manager to use new addonPath
	var ttl time.Duration = 1 * time.Hour
	if cfg, err := a.storer.GetConfig(); err == nil {
		ttl = time.Duration(cfg.CatalogCacheTTL) * time.Second
	}
	provider := catalog.New(composite.New(esoui.NewESOUIProvider(), a.newMundusProvider()), ttl)
	addonm := manager.New(provider, a.storer)
	addonm.SetEventCallback(func(eventName string, data interface{}) {
		runtime.EventsEmit(a.ctx, eventName, data)
	})
	a.setAddonManager(addonm)

	runtime.EventsEmit(a.ctx, "context-changed", name)
	runtime.EventsEmit(a.ctx, "update-check-finished")
	if cfg, err := a.storer.GetConfig(); err == nil && cfg.IsAutoSyncEnabled() && cfg.HasSyncCloudDestinations() && privacy.IsEnabled(cfg, privacy.ServiceCloudBackups) {
		go a.runAutoSync("auto")
	}
	return nil
}

// AutoDetectContexts scans common install locations for Live and PTS environments.
func (a *App) AutoDetectContexts(drives []string) map[string]string {
	return store.DetectContexts(drives)
}

// GetAvailableDrives returns a list of available system drives.
func (a *App) GetAvailableDrives() []string {
	return store.GetAvailableDrives()
}

// SetWindowTheme updates the native window titlebar theme.
func (a *App) SetWindowTheme(theme string) {
	switch theme {
	case "dark":
		runtime.WindowSetDarkTheme(a.ctx)
	case "light":
		runtime.WindowSetLightTheme(a.ctx)
	default:
		runtime.WindowSetSystemDefaultTheme(a.ctx)
	}
}

// SelectAddonDir opens a native directory picker dialog for the user to select their ESO AddOns folder.
func (a *App) SelectAddonDir() (string, error) {
	path, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select ESO AddOns Directory",
	})
	return path, err
}

// SelectSavedVariablesDir opens a native directory picker dialog for the user to select their ESO SavedVariables folder.
func (a *App) SelectSavedVariablesDir() (string, error) {
	path, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select ESO SavedVariables Directory",
	})
	return path, err
}

// SelectBackupDir opens a native directory picker dialog for the user to select their Backup folder.
func (a *App) SelectBackupDir() (string, error) {
	path, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select Backup Directory",
	})
	return path, err
}

// GetBackups returns all available backups.
func (a *App) GetBackups() ([]backup.BackupMeta, error) {
	if a.backupm == nil {
		return nil, fmt.Errorf("backup manager not initialized")
	}
	return a.backupm.ListBackups()
}

// QueueCreateBackup adds a backup task to the background queue.
func (a *App) QueueCreateBackup(name string) {
	_ = a.QueueCreateBackupToDestinations(name, nil)
}

// QueueCreateBackupToDestinations adds a backup task targeting specific destinations ("local" and/or remote IDs).
func (a *App) QueueCreateBackupToDestinations(name string, destinationIDs []string) error {
	if a.queuem == nil || a.backupm == nil {
		return fmt.Errorf("backup manager not initialized")
	}
	targets := append([]string(nil), destinationIDs...)
	hasRemoteTarget := false
	for _, id := range targets {
		trimmed := strings.TrimSpace(id)
		if trimmed != "" && trimmed != "local" {
			hasRemoteTarget = true
			break
		}
	}
	if hasRemoteTarget && a.storer != nil {
		cfg, err := a.storer.GetConfig()
		if err != nil {
			return fmt.Errorf("failed to read config: %w", err)
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
			return err
		}
	}
	logger.Infof("Queueing backup with name: %s (targets: %v)", name, targets)
	a.queuem.Add(queue.TypeCreateBackup, "Creating Backup: "+name, func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Creating backup...")
		_, err := a.backupm.CreateBackupToDestinations(name, targets)
		if err == nil && a.ctx != nil {
			runtime.EventsEmit(a.ctx, "backups-updated", nil)
		}
		return err
	})
	return nil
}

// QueueUploadBackupToDestinations pushes an existing backup to additional cloud destination(s).
func (a *App) QueueUploadBackupToDestinations(filename string, destinationIDs []string) {
	if a.queuem == nil || a.backupm == nil {
		return
	}
	targets := append([]string(nil), destinationIDs...)
	logger.Infof("Queueing upload of backup %s to destinations: %v", filename, targets)
	a.queuem.Add(queue.TypeCreateBackup, "Uploading Backup: "+filename, func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Uploading backup to cloud destinations...")
		_, err := a.backupm.UploadBackupToDestinations(filename, targets)
		if err == nil && a.ctx != nil {
			runtime.EventsEmit(a.ctx, "backups-updated", nil)
		}
		return err
	})
}

// QueueRestoreBackup adds a restore backup task to the background queue.
func (a *App) QueueRestoreBackup(filename string) {
	if a.queuem == nil || a.backupm == nil {
		return
	}
	logger.Infof("Queueing restore for backup: %s", filename)
	a.queuem.Add(queue.TypeRestoreBackup, "Restoring Backup: "+filename, func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Restoring backup...")
		res, err := a.backupm.RestoreBackupWithResult(filename)
		if err != nil {
			return err
		}
		if res != nil && len(res.MissingAddonIDs) > 0 {
			_ = a.QueueImportSelected(res.MissingAddonIDs)
		}
		if a.ctx != nil {
			runtime.EventsEmit(a.ctx, "backups-updated", nil)
		}
		return nil
	})
}

// QueueDeleteBackup adds a delete backup task to the background queue.
func (a *App) QueueDeleteBackup(filename string) {
	a.QueueDeleteBackupFromDestinations(filename, nil)
}

// QueueDeleteBackupFromDestinations removes a backup snapshot from the selected destination IDs.
func (a *App) QueueDeleteBackupFromDestinations(filename string, destinationIDs []string) {
	if a.queuem == nil || a.backupm == nil {
		return
	}
	targets := append([]string(nil), destinationIDs...)
	logger.Infof("Queueing deletion for backup: %s (targets: %v)", filename, targets)
	a.queuem.Add(queue.TypeDeleteBackup, "Deleting Backup: "+filename, func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Deleting backup...")
		_, err := a.backupm.DeleteBackupFromDestinations(filename, targets)
		if err == nil && a.ctx != nil {
			runtime.EventsEmit(a.ctx, "backups-updated", nil)
		}
		return err
	})
}

// AuthenticateGDrive begins the OAuth flow for Google Drive.
// When Mundus Account is enabled, it signs in or links Google through the unified Mundus Account flow.
func (a *App) AuthenticateGDrive() error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err == nil && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
		if cfg.AccountSessionToken != "" {
			_, err := a.StartProviderLink("google")
			return err
		}
		_, err := a.StartAccountLogin("google")
		return err
	}
	return backup.AuthenticateGDrive(a.storer)
}

// OpenBackupFolder opens the backup directory in the OS file explorer or browser.
func (a *App) OpenBackupFolder() error {
	return a.OpenDestinationLocation("")
}

// OpenDestinationLocation opens a specific destination ("local" or remote ID) in the file explorer or browser.
func (a *App) OpenDestinationLocation(destID string) error {
	if a.backupm == nil {
		return fmt.Errorf("backup manager not initialized")
	}
	loc, typ, err := a.backupm.GetDestinationStorageLocation(destID)
	if err != nil {
		return err
	}

	if typ == "url" {
		if a.ctx != nil {
			runtime.BrowserOpenURL(a.ctx, loc)
		} else {
			return browser.OpenURL(loc)
		}
		return nil
	}

	os.MkdirAll(loc, 0755)
	return browser.OpenFile(loc)
}

// GetCloudDestinations returns all configured (and migrated legacy) cloud backup/sync destinations.
func (a *App) GetCloudDestinations() ([]store.CloudDestination, error) {
	if a.storer == nil {
		return nil, fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	return cfg.EffectiveCloudDestinations(), nil
}

func generateCloudDestinationID(provider string) string {
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s-%s", provider, hex.EncodeToString(b))
}

// UpsertCloudDestination adds or updates a cloud backup/sync destination in config.
func (a *App) UpsertCloudDestination(dest store.CloudDestination) ([]store.CloudDestination, error) {
	if a.storer == nil {
		return nil, fmt.Errorf("store not initialized")
	}
	dest.Provider = strings.ToLower(strings.TrimSpace(dest.Provider))
	if !store.IsCloudProvider(dest.Provider) {
		return nil, fmt.Errorf("unsupported cloud provider %q", dest.Provider)
	}
	if strings.TrimSpace(dest.Name) == "" {
		dest.Name = store.DefaultCloudDestinationName(dest.Provider)
	}
	if strings.TrimSpace(dest.ID) == "" {
		dest.ID = generateCloudDestinationID(dest.Provider)
	}

	cfg, err := a.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	dests := cfg.EffectiveCloudDestinations()

	updated := false
	for i := range dests {
		if dests[i].ID == dest.ID {
			if dest.OAuthToken == "" && dests[i].OAuthToken != "" {
				dest.OAuthToken = dests[i].OAuthToken
			}
			dests[i] = dest
			updated = true
			break
		}
	}
	if !updated {
		dests = append(dests, dest)
	}

	cfg.CloudDestinations = dests
	cfg.SyncLegacyProviderField()
	if err := a.storer.SaveConfig(cfg); err != nil {
		return nil, err
	}
	if a.ctx != nil {
		if status, sErr := a.GetSyncStatus(); sErr == nil {
			runtime.EventsEmit(a.ctx, "sync-status-changed", status)
		}
	}
	return cfg.CloudDestinations, nil
}

// RemoveCloudDestination deletes a configured cloud destination by ID.
func (a *App) RemoveCloudDestination(destID string) ([]store.CloudDestination, error) {
	if a.storer == nil {
		return nil, fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	dests := cfg.EffectiveCloudDestinations()
	filtered := make([]store.CloudDestination, 0, len(dests))
	for _, d := range dests {
		if d.ID != destID {
			filtered = append(filtered, d)
		}
	}
	cfg.CloudDestinations = filtered
	if destID == store.LegacyDestinationID("gdrive") {
		cfg.GDriveToken = ""
	} else if destID == store.LegacyDestinationID("onedrive") {
		cfg.OneDriveToken = ""
	} else if destID == store.LegacyDestinationID("dropbox") {
		cfg.DropboxToken = ""
	}
	if len(cfg.CloudDestinations) == 0 {
		cfg.CloudProvider = "local"
	} else {
		cfg.SyncLegacyProviderField()
	}
	if err := a.storer.SaveConfig(cfg); err != nil {
		return nil, err
	}
	if a.ctx != nil {
		if status, sErr := a.GetSyncStatus(); sErr == nil {
			runtime.EventsEmit(a.ctx, "sync-status-changed", status)
		}
	}
	return cfg.CloudDestinations, nil
}

// TestCloudDestination tests connectivity and credentials for a cloud destination.
func (a *App) TestCloudDestination(dest store.CloudDestination) error {
	if a.storer == nil || a.backupm == nil {
		return fmt.Errorf("backup manager not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}
	if dest.ID != "" && dest.OAuthToken == "" {
		if existing, _, ok := cfg.FindCloudDestination(dest.ID); ok && existing.OAuthToken != "" {
			dest.OAuthToken = existing.OAuthToken
		}
	}
	return a.backupm.TestDestinationConnection(dest)
}

// AuthenticateCloudDestination runs the interactive OAuth flow for a cloud destination.
func (a *App) AuthenticateCloudDestination(destID string) error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}
	dest, _, ok := cfg.FindCloudDestination(destID)
	if !ok {
		return fmt.Errorf("cloud destination %q not found", destID)
	}
	// Ensure CloudDestinations slice is materialized before saving OAuth token
	if len(cfg.CloudDestinations) == 0 {
		cfg.CloudDestinations = cfg.EffectiveCloudDestinations()
		_ = a.storer.SaveConfig(cfg)
	}

	switch dest.Provider {
	case "gdrive":
		if dest.UseAccount && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
			if cfg.AccountSessionToken != "" {
				_, err := a.StartProviderLink("google")
				return err
			}
			_, err := a.StartAccountLogin("google")
			return err
		}
		return backup.AuthenticateGDriveDestination(a.storer, dest.ID)
	case "onedrive":
		if dest.UseAccount && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
			if cfg.AccountSessionToken != "" {
				_, err := a.StartProviderLink("microsoft")
				return err
			}
			_, err := a.StartAccountLogin("microsoft")
			return err
		}
		return backup.AuthenticateOneDriveDestination(a.storer, dest.ID, dest.ClientID)
	case "dropbox":
		return backup.AuthenticateDropboxDestination(a.storer, dest.ID, dest.ClientID)
	default:
		return fmt.Errorf("provider %q does not use OAuth authentication", dest.Provider)
	}
}

// DisconnectCloudDestination clears stored OAuth credentials for a cloud destination.
func (a *App) DisconnectCloudDestination(destID string) error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	if err := backup.DisconnectCloudDestination(a.storer, destID); err != nil {
		return err
	}
	if a.ctx != nil {
		if status, err := a.GetSyncStatus(); err == nil {
			runtime.EventsEmit(a.ctx, "sync-status-changed", status)
		}
	}
	return nil
}

// GetSyncStatus returns the multi-machine cloud sync status for the active context.
func (a *App) GetSyncStatus() (*backup.SyncStatus, error) {
	if a.backupm == nil {
		return nil, fmt.Errorf("backup manager not initialized")
	}
	return a.backupm.CheckSyncStatus()
}

// QueueSyncNow runs a cloud synchronization pass in the background queue ("auto", "push", or "pull").
func (a *App) QueueSyncNow(resolution string) {
	a.QueueSyncDestination("", resolution)
}

// QueueSyncDestination runs synchronization for a specific destination ID (or all sync-enabled destinations when empty).
func (a *App) QueueSyncDestination(destID, resolution string) {
	if a.queuem == nil || a.backupm == nil {
		return
	}
	if resolution == "" {
		resolution = "auto"
	}
	logger.Infof("Queueing cloud sync (dest=%q, resolution=%s)", destID, resolution)
	a.queuem.Add(queue.TypeCreateBackup, "Syncing with Cloud ("+resolution+")", func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Synchronizing data with cloud...")
		return a.runAutoSyncForDestination(destID, resolution)
	})
}

func (a *App) runAutoSync(resolution string) error {
	return a.runAutoSyncForDestination("", resolution)
}

func (a *App) runAutoSyncForDestination(destID, resolution string) error {
	if a.backupm == nil {
		return fmt.Errorf("backup manager not initialized")
	}
	res, err := a.backupm.SyncDestination(destID, resolution)
	if a.ctx != nil {
		if status, sErr := a.backupm.CheckSyncStatus(); sErr == nil {
			runtime.EventsEmit(a.ctx, "sync-status-changed", status)
		}
	}
	if err != nil {
		return err
	}
	if res != nil && len(res.MissingAddonIDs) > 0 {
		_ = a.QueueImportSelected(res.MissingAddonIDs)
	}
	if a.ctx != nil {
		runtime.EventsEmit(a.ctx, "sync-completed", res)
		runtime.EventsEmit(a.ctx, "backups-updated", nil)
	}
	return nil
}

func (a *App) scheduleDebouncedAutoSync() {
	if a.storer == nil || a.backupm == nil {
		return
	}
	cfg, err := a.storer.GetConfig()
	if err != nil || !cfg.IsAutoSyncEnabled() || !cfg.HasSyncCloudDestinations() || !privacy.IsEnabled(cfg, privacy.ServiceCloudBackups) {
		return
	}
	a.syncDebounceMu.Lock()
	defer a.syncDebounceMu.Unlock()
	if a.syncDebounceTimer != nil {
		a.syncDebounceTimer.Stop()
	}
	a.syncDebounceTimer = time.AfterFunc(5*time.Second, func() {
		_ = a.runAutoSync("auto")
	})
}

// DisconnectGDrive clears legacy local Google Drive tokens.
func (a *App) DisconnectGDrive() error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	if err := backup.DisconnectGDrive(a.storer); err != nil {
		return err
	}
	if a.ctx != nil {
		if status, err := a.GetSyncStatus(); err == nil {
			runtime.EventsEmit(a.ctx, "sync-status-changed", status)
		}
	}
	return nil
}

// SetupBackupEncryption enables AES-256-GCM envelope encryption using passphrase and/or social recovery secret.
func (a *App) SetupBackupEncryption(passphrase string) (string, error) {
	if a.storer == nil {
		return "", fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return "", err
	}
	recoverySecret := cfg.SocialToken
	vaultKey, headerJSON, err := backup.SetupVaultEncryption(passphrase, recoverySecret)
	if err != nil {
		return "", err
	}
	cfg.BackupEncryptionEnabled = true
	cfg.BackupVaultKey = vaultKey
	cfg.BackupEnvelopeHeader = headerJSON
	if err := a.storer.SaveConfig(cfg); err != nil {
		return "", err
	}
	if a.ctx != nil {
		if status, sErr := a.GetSyncStatus(); sErr == nil {
			runtime.EventsEmit(a.ctx, "sync-status-changed", status)
		}
	}
	if cfg.SocialHandle != "" && cfg.SocialToken != "" {
		return social.FormatRecoveryKey(cfg.SocialHandle, cfg.SocialToken), nil
	}
	return "", nil
}

// DisableBackupEncryption disables client-side archive encryption for future syncs/backups.
func (a *App) DisableBackupEncryption() error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	cfg.BackupEncryptionEnabled = false
	if err := a.storer.SaveConfig(cfg); err != nil {
		return err
	}
	if a.ctx != nil {
		if status, sErr := a.GetSyncStatus(); sErr == nil {
			runtime.EventsEmit(a.ctx, "sync-status-changed", status)
		}
	}
	return nil
}

// UnlockBackupEncryption unlocks the local VaultKey using either the sync passphrase or portable recovery key.
func (a *App) UnlockBackupEncryption(passphraseOrKey string) error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	if a.backupm != nil {
		_, _ = a.backupm.CheckSyncStatus()
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	if cfg.BackupEnvelopeHeader == "" {
		return fmt.Errorf("no encrypted vault header found")
	}
	vaultKey, err := backup.UnlockVaultKey(cfg.BackupEnvelopeHeader, passphraseOrKey)
	if err != nil {
		return err
	}
	cfg.BackupVaultKey = vaultKey
	cfg.BackupEncryptionEnabled = true
	if err := a.storer.SaveConfig(cfg); err != nil {
		return err
	}
	if a.ctx != nil {
		if status, sErr := a.GetSyncStatus(); sErr == nil {
			runtime.EventsEmit(a.ctx, "sync-status-changed", status)
		}
	}
	return nil
}

// ListProfiles returns all saved AddOn profiles.
func (a *App) ListProfiles() ([]profile.Profile, error) {
	if a.profilem == nil {
		return nil, fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.ListProfiles()
}

// QueueSaveProfile adds a save profile task to the background queue.
func (a *App) QueueSaveProfile(name string) {
	a.QueueSaveProfileWithScope(name, "")
}

// QueueSaveProfileWithScope adds a save profile task with scope to the background queue.
func (a *App) QueueSaveProfileWithScope(name string, scope string) {
	if a.queuem == nil || a.profilem == nil {
		return
	}
	logger.Infof("Queueing save profile with name: %s (scope: %s)", name, scope)
	a.queuem.Add(queue.TypeSaveProfile, "Saving Profile: "+name, func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Saving profile...")
		return a.profilem.SaveProfileWithScope(name, scope)
	})
}

// QueueApplyProfile adds an apply profile task to the background queue.
func (a *App) QueueApplyProfile(id string) {
	a.QueueApplyProfileWithScope(id, "", false)
}

// QueueApplyProfileWithScope adds an apply profile task with target scope to the background queue.
func (a *App) QueueApplyProfileWithScope(id string, targetScope string, syncCharacters bool) {
	if a.queuem == nil || a.profilem == nil {
		return
	}
	logger.Infof("Queueing apply profile with ID: %s (targetScope: %s, syncCharacters: %v)", id, targetScope, syncCharacters)
	a.queuem.Add(queue.TypeApplyProfile, "Applying Profile", func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Applying profile...")
		return a.profilem.ApplyProfileWithScope(id, targetScope, syncCharacters)
	})
}

// QueueDeleteProfile adds a delete profile task to the background queue.
func (a *App) QueueDeleteProfile(id string) {
	if a.queuem == nil || a.profilem == nil {
		return
	}
	logger.Infof("Queueing delete profile with ID: %s", id)
	a.queuem.Add(queue.TypeDeleteProfile, "Deleting Profile", func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Deleting profile...")
		return a.profilem.DeleteProfile(id)
	})
}

// GetProfileLinks returns character-to-profile link mappings.
func (a *App) GetProfileLinks() (map[string]string, error) {
	if a.profilem == nil {
		return make(map[string]string), nil
	}
	return a.profilem.GetProfileLinks()
}

// LinkCharacterToProfile links a character to a profile and syncs its loadout.
func (a *App) LinkCharacterToProfile(charKey string, profileID string) error {
	if a.profilem == nil {
		return fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.LinkCharacterToProfile(charKey, profileID)
}

// UnlinkCharacter unlinks a character from any profile.
func (a *App) UnlinkCharacter(charKey string) error {
	if a.profilem == nil {
		return fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.UnlinkCharacter(charKey)
}

// DuplicateProfile duplicates an existing profile loadout with a new name.
func (a *App) DuplicateProfile(id string, newName string) (profile.Profile, error) {
	if a.profilem == nil {
		return profile.Profile{}, fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.DuplicateProfile(id, newName)
}

// CreateSubProfile creates a sub-profile inheriting from a parent base profile.
func (a *App) CreateSubProfile(parentID string, name string) (profile.Profile, error) {
	if a.profilem == nil {
		return profile.Profile{}, fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.CreateSubProfile(parentID, name)
}

// GetProfileAddonDetails returns addon details with inheritance and override metadata.
func (a *App) GetProfileAddonDetails(id string) ([]profile.ProfileAddonDetail, error) {
	if a.profilem == nil {
		return nil, fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.GetProfileAddonDetails(id)
}

// ResetProfileAddonOverride removes an addon override from a sub-profile, restoring inheritance from parent.
func (a *App) ResetProfileAddonOverride(id string, addonDir string) error {
	if a.profilem == nil {
		return fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.ResetProfileAddonOverride(id, addonDir)
}

// RenameProfile renames an existing profile.
func (a *App) RenameProfile(id string, newName string) error {
	if a.profilem == nil {
		return fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.RenameProfile(id, newName)
}

// SetProfileLinkedCharacters sets all characters linked to a profile.
func (a *App) SetProfileLinkedCharacters(profileID string, charKeys []string) error {
	if a.profilem == nil {
		return fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.SetProfileLinkedCharacters(profileID, charKeys)
}

// SetProfileAutoLinkTags configures the character tag rule on a profile.
func (a *App) SetProfileAutoLinkTags(profileID string, tags []string, matchMode string, applyNow bool) (profile.Profile, error) {
	if a.profilem == nil {
		return profile.Profile{}, fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.SetProfileAutoLinkTags(profileID, tags, matchMode, applyNow)
}

// GetEffectiveProfileLinks returns effective character-to-profile links combining manual links and tag rules.
func (a *App) GetEffectiveProfileLinks() (map[string]profile.EffectiveCharacterLink, error) {
	if a.profilem == nil {
		return nil, fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.ResolveEffectiveLinks()
}

// GetCharacterEffectiveLink returns the effective profile link for a single character, if any.
func (a *App) GetCharacterEffectiveLink(charKey string) (profile.EffectiveCharacterLink, error) {
	if a.profilem == nil {
		return profile.EffectiveCharacterLink{}, fmt.Errorf("profile manager not initialized")
	}
	links, err := a.profilem.ResolveEffectiveLinks()
	if err != nil {
		return profile.EffectiveCharacterLink{}, err
	}
	if link, ok := links[charKey]; ok {
		return link, nil
	}
	for k, link := range links {
		if strings.EqualFold(k, charKey) {
			return link, nil
		}
	}
	return profile.EffectiveCharacterLink{}, nil
}

// SetProfileAddonTagRules configures ordered addon tag rules on a profile.
func (a *App) SetProfileAddonTagRules(profileID string, rules []profile.AddonTagRule, syncLinked bool) (profile.Profile, error) {
	if a.profilem == nil {
		return profile.Profile{}, fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.SetProfileAddonTagRules(profileID, rules, syncLinked)
}

// SyncProfileToLinkedCharacters syncs a profile's effective loadout to all manually and tag-linked characters.
func (a *App) SyncProfileToLinkedCharacters(profileID string) error {
	if a.profilem == nil {
		return fmt.Errorf("profile manager not initialized")
	}
	return a.profilem.SyncProfileToLinkedCharacters(profileID)
}

// SetAddonTags updates user-assigned tags for an installed addon and optionally syncs affected profiles.
func (a *App) SetAddonTags(addonKey string, tags []string, syncAffectedProfiles bool) (manager.AddonTagUpdateResult, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return manager.AddonTagUpdateResult{}, fmt.Errorf("addon manager not initialized")
	}
	return addonm.SetAddonTags(addonKey, tags, syncAffectedProfiles)
}

// SetAddonsEnabledByTagForScope bulk enables or disables all installed addons matching tag in the target scope.
func (a *App) SetAddonsEnabledByTagForScope(tag string, enabled bool, scope string, syncCharacters bool) ([]string, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.SetAddonsEnabledByTagForScope(tag, enabled, scope, syncCharacters)
}

// CopyScopeSettings duplicates addon enabled/disabled states between any two scopes.
func (a *App) CopyScopeSettings(sourceScope string, targetScope string, syncCharacters bool) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.CopyScopeSettings(sourceScope, targetScope, syncCharacters)
}

// GetProviders returns list of available sub-providers.
func (a *App) GetProviders() []domain.ProviderInfo {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil
	}
	return addonm.GetProviders()
}

// SearchAddons searches for addons by query string and provider.
func (a *App) SearchAddons(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.Search(query, provider)
}

// GetCategories returns all available categories from the provider.
func (a *App) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetCategories(provider)
}

// BrowseAddons returns all addons from the catalog, optionally filtered by category name and provider.
// If category is empty, all addons are returned.
func (a *App) BrowseAddons(category string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	catalog, err := addonm.GetCatalog(provider)
	if err != nil {
		return nil, err
	}
	if category == "" {
		return catalog, nil
	}
	var filtered []domain.AddonMetadata
	for _, addon := range catalog {
		if addon.Category == category {
			filtered = append(filtered, addon)
		}
	}
	return filtered, nil
}

// GetChangeLog fetches the changelog text for a specific addon by ID.
func (a *App) GetChangeLog(id string) (string, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return "", fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetChangeLog(id)
}

// ListInstalledAddons returns all locally installed addons for the global scope.
func (a *App) ListInstalledAddons() ([]manager.Addon, error) {
	return a.ListInstalledAddonsForScope("")
}

// ListInstalledAddonsForScope returns all locally installed addons with state for the given scope.
func (a *App) ListInstalledAddonsForScope(scope string) ([]manager.Addon, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.ListInstalledForScope(scope)
}

// GetAddonScopes returns all discovered accounts and characters.
func (a *App) GetAddonScopes() (domain.AddonScopes, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return domain.AddonScopes{}, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetAddonScopes()
}

// GetAccountScopesConfig returns user-configured custom accounts and hidden scopes.
func (a *App) GetAccountScopesConfig() ([]domain.AccountScope, []string, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetAccountScopesConfig()
}

// SaveAccountScopes persists user-defined custom accounts and hidden scopes in configuration.
func (a *App) SaveAccountScopes(customAccounts []domain.AccountScope, hiddenScopes []string) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.SaveAccountScopes(customAccounts, hiddenScopes)
}

// SetScopeHidden marks an account or character scope as hidden (inactive) or visible (active).
func (a *App) SetScopeHidden(scopeKey string, hidden bool) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.SetScopeHidden(scopeKey, hidden)
}

// GetAddonDetails fetches the addon metadata and parses its ZIP to get its dependencies by ID or URL.
func (a *App) GetAddonDetails(urlOrID string) (*domain.AddonMetadata, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	id := manager.ParseAddonID(urlOrID)
	if id == "" {
		return nil, fmt.Errorf("invalid addon URL or ID")
	}
	return addonm.GetAddonDetails(id)
}

// LinkUnmanagedAddon links an unmanaged addon to an ESOUI ID.
func (a *App) LinkUnmanagedAddon(folderName string, id string) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.LinkUnmanagedAddon(folderName, id)
}

// UnlinkAddon removes mundus.json from an installed addon folder, converting it back to Unmanaged.
func (a *App) UnlinkAddon(folderOrID string) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.UnlinkAddon(folderOrID)
}

func (a *App) LinkUnmanagedWithConflict(folderName string, title string, matches []esoui.APIAddon) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.LinkUnmanagedWithConflict(folderName, title, matches)
}

// ImportMinionConfig opens a file dialog to parse a minion.xml file and links all found addons.
func (a *App) ImportMinionConfig() error {
	defaultDir := ""
	if home, err := os.UserHomeDir(); err == nil {
		defaultDir = filepath.Join(home, ".minion")
	}

	opts := runtime.OpenDialogOptions{
		Title:            "Select minion.xml",
		DefaultDirectory: defaultDir,
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Minion Config (*.xml)",
				Pattern:     "*.xml",
			},
		},
	}
	xmlPath, err := runtime.OpenFileDialog(a.ctx, opts)
	if err != nil {
		return fmt.Errorf("failed to open file dialog: %w", err)
	}
	if xmlPath == "" {
		return nil // User cancelled
	}

	data, err := os.ReadFile(xmlPath)
	if err != nil {
		return err
	}

	matches := regexp.MustCompile(`(?i)<addon[^>]*\buid="(\d+)"`).FindAllStringSubmatch(string(data), -1)
	if len(matches) == 0 {
		return fmt.Errorf("no addons found in minion.xml")
	}

	a.queuem.Add(queue.TypeMinionImport, "Importing from Minion", func(ctx context.Context, setName func(string), progress func(string)) error {
		client := esoui.NewClient()
		list, _ := client.GetFileList()

		addonMap := make(map[string]esoui.APIAddon)
		for _, a := range list {
			addonMap[a.UIID] = a
		}

		cfg, _ := a.storer.GetConfig()
		concurrency := cfg.QueueConcurrentAutoLinks
		if concurrency <= 0 {
			concurrency = 3
		}

		var wg sync.WaitGroup
		var mu sync.Mutex
		var errs []string
		var processedCount int

		matchChan := make(chan string, len(matches))
		for _, match := range matches {
			matchChan <- match[1]
		}
		close(matchChan)

		worker := func() {
			defer wg.Done()
			for uid := range matchChan {
				select {
				case <-ctx.Done():
					return
				default:
				}

				apiAddon, ok := addonMap[uid]
				var err error

				if ok && len(apiAddon.UIDir) > 0 {
					// Only link the primary existing directory associated with this addon
					// to avoid creating duplicate mundus.json files across secondary folders
					var existingDirs []string
					for _, dir := range apiAddon.UIDir {
						dirPath := filepath.Join(cfg.AddonPath, dir)
						if info, statErr := os.Stat(dirPath); statErr == nil && info.IsDir() {
							existingDirs = append(existingDirs, dir)
						}
					}

					primaryDir := ""
					if len(existingDirs) == 1 {
						primaryDir = existingDirs[0]
					} else if len(existingDirs) > 1 {
						// Prefer non-library directory or exact title match
						cleanAddonName := strings.ToLower(domain.CleanString(apiAddon.UIName))
						cleanAddonName = strings.ReplaceAll(cleanAddonName, " ", "")
						for _, dir := range existingDirs {
							cleanDir := strings.ToLower(domain.CleanString(dir))
							cleanDir = strings.ReplaceAll(cleanDir, " ", "")
							if cleanDir == cleanAddonName {
								primaryDir = dir
								break
							}
						}
						if primaryDir == "" {
							for _, dir := range existingDirs {
								if !strings.HasPrefix(strings.ToLower(dir), "lib") {
									primaryDir = dir
									break
								}
							}
						}
						if primaryDir == "" {
							primaryDir = existingDirs[0]
						}
					}

					if primaryDir != "" {
						if linkErr := a.LinkUnmanagedAddon(primaryDir, uid); linkErr != nil {
							err = linkErr
						}
					}
				} else {
					// Fallback to downloading/installing if directory info is missing
					if addonm := a.getAddonManager(); addonm != nil {
						_, err = addonm.Install(uid)
					} else {
						err = fmt.Errorf("addon manager not initialized")
					}
				}

				mu.Lock()
				processedCount++
				name := uid
				if ok && apiAddon.UIName != "" {
					name = apiAddon.UIName
				}
				progress(fmt.Sprintf("[%d/%d] Imported %s", processedCount, len(matches), name))

				if err != nil {
					errs = append(errs, fmt.Sprintf("ID %s: %v", uid, err))
				}
				mu.Unlock()
			}
		}

		for i := 0; i < concurrency; i++ {
			wg.Add(1)
			go worker()
		}

		wg.Wait()

		select {
		case <-ctx.Done():
			return fmt.Errorf("cancelled")
		default:
		}

		runtime.EventsEmit(a.ctx, "update-check-finished")

		if len(errs) > 0 {
			return fmt.Errorf("imported with errors:\n%s", strings.Join(errs, "\n"))
		}
		return nil
	})

	return nil
}

// SearchDependency searches for a dependency and returns potential matches and the best fuzzy match ID.
func (a *App) SearchDependency(depName string) (*manager.DependencyResolution, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	logger.Infof("Searching for dependency: %s", depName)
	return addonm.SearchDependency(depName)
}

// ExportAddons exports the current list of installed addons to a user-selected file.
// Returns the path the file was saved to, or empty string if cancelled.
func (a *App) ExportAddons(format string) (string, error) {
	addons, err := a.ListInstalledAddons()
	if err != nil {
		return "", fmt.Errorf("failed to list addons: %w", err)
	}

	exporter, err := export.GetExporter(format)
	if err != nil {
		return "", err
	}

	opts := runtime.SaveDialogOptions{
		Title:           "Export Addons List",
		DefaultFilename: fmt.Sprintf("mundus-addons.%s", format),
		Filters: []runtime.FileFilter{
			{
				DisplayName: exporter.DisplayName(),
				Pattern:     exporter.Extension(),
			},
		},
	}

	savePath, err := runtime.SaveFileDialog(a.ctx, opts)
	if err != nil {
		return "", fmt.Errorf("failed to open save dialog: %w", err)
	}

	if savePath == "" {
		return "", nil // User cancelled
	}

	data, err := exporter.Export(addons)
	if err != nil {
		return "", fmt.Errorf("failed to export addons: %w", err)
	}

	err = os.WriteFile(savePath, data, 0644)
	if err != nil {
		return "", fmt.Errorf("failed to write export file: %w", err)
	}

	return savePath, nil
}

// ShareLinksResult holds the web URL and mundus:// URI for sharing addons.
type ShareLinksResult struct {
	Web          string `json:"web"`
	URI          string `json:"uri"`
	Count        int    `json:"count,omitempty"`
	SkippedCount int    `json:"skipped_count,omitempty"`
}

// GetAddonShareLinks generates both the HTTPS web share URL and the mundus:// custom URI for a single addon.
func (a *App) GetAddonShareLinks(addonID string) (*ShareLinksResult, error) {
	useShortener := true
	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil {
			useShortener = privacy.IsEnabled(cfg, privacy.ServiceShareShortener)
		}
	}

	var webLink string
	var err error
	if useShortener {
		webLink, err = share.BuildAddonWebLink("", addonID)
	} else {
		webLink, err = share.BuildAddonWebLinkDirect("", addonID)
	}
	if err != nil {
		return nil, err
	}
	uri, err := share.BuildAddonURI(addonID)
	if err != nil {
		return nil, err
	}
	return &ShareLinksResult{
		Web: webLink,
		URI: uri,
	}, nil
}

// GetInstalledShareLinks generates both the HTTPS web share URL and the mundus:// custom URI for all installed managed addons.
func (a *App) GetInstalledShareLinks() (*ShareLinksResult, error) {
	installed, err := a.ListInstalledAddons()
	if err != nil {
		return nil, fmt.Errorf("failed to list installed addons: %w", err)
	}

	ids, skipped := share.FilterShareableAddons(installed)
	if len(ids) == 0 {
		return nil, fmt.Errorf("no shareable managed addons found")
	}

	useShortener := true
	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil {
			useShortener = privacy.IsEnabled(cfg, privacy.ServiceShareShortener)
		}
	}

	var webLink string
	if useShortener {
		webLink, err = share.BuildListWebLink("", ids)
	} else {
		webLink, err = share.BuildListWebLinkDirect("", ids)
	}
	if err != nil {
		return nil, err
	}
	uri, err := share.BuildListURI(ids)
	if err != nil {
		return nil, err
	}

	return &ShareLinksResult{
		Web:          webLink,
		URI:          uri,
		Count:        len(ids),
		SkippedCount: skipped,
	}, nil
}

// ParseShareLink parses a share link (web URL or mundus:// URI) and returns the payload.
func (a *App) ParseShareLink(rawLink string) (*share.SharePayload, error) {
	return share.Parse(rawLink)
}

// PreviewSharedAddons resolves metadata for a list of shared addon IDs without installing them,
// returning domain.Addon objects suitable for display in the import wizard.
func (a *App) PreviewSharedAddons(ids []string) ([]domain.Addon, error) {
	if len(ids) == 0 {
		return nil, fmt.Errorf("no addon IDs provided")
	}

	installed, _ := a.ListInstalledAddons()
	installedMap := make(map[string]domain.Addon)
	for _, inst := range installed {
		if inst.Metadata.ID != "" {
			installedMap[inst.Metadata.ID] = inst
			norm := manager.ParseAddonID(inst.Metadata.ID)
			if norm != "" {
				installedMap[norm] = inst
			}
		}
	}

	// Filter and sanitize IDs
	var validIDs []string
	seen := make(map[string]bool)
	for _, raw := range ids {
		norm := manager.ParseAddonID(raw)
		if norm != "" && !seen[norm] {
			seen[norm] = true
			validIDs = append(validIDs, norm)
		}
	}

	// Build catalog lookup map to avoid downloading full zip files if metadata is in cache
	catalogMap := make(map[string]domain.AddonMetadata)
	if addonm := a.getAddonManager(); addonm != nil {
		if cat, err := addonm.GetCatalog(domain.ProviderInfo{}); err == nil {
			for _, m := range cat {
				if m.ID != "" {
					catalogMap[m.ID] = m
					if norm := manager.ParseAddonID(m.ID); norm != "" {
						catalogMap[norm] = m
					}
				}
			}
		}
	}

	results := make([]domain.Addon, len(validIDs))
	var wg sync.WaitGroup
	sem := make(chan struct{}, 5) // max 5 concurrent requests

	for idx, id := range validIDs {
		if existing, ok := installedMap[id]; ok {
			results[idx] = existing
			continue
		}
		if cachedMeta, ok := catalogMap[id]; ok {
			results[idx] = domain.Addon{
				Metadata: cachedMeta,
				Status:   domain.StatusAvailable,
			}
			continue
		}

		wg.Add(1)
		go func(i int, addonID string) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			addonm := a.getAddonManager()
			var meta *domain.AddonMetadata
			var err error
			if addonm != nil {
				meta, err = addonm.GetAddonDetails(addonID)
			}
			if err == nil && meta != nil {
				results[i] = domain.Addon{
					Metadata: *meta,
					Status:   domain.StatusAvailable,
				}
			} else {
				results[i] = domain.Addon{
					Metadata: domain.AddonMetadata{
						ID:   addonID,
						Name: addonID,
					},
					Status: domain.StatusAvailable,
				}
			}
		}(idx, id)
	}

	wg.Wait()
	return results, nil
}

// ExportWizardTasks exports a list of UnmanagedMatchTask objects to a user-selected file.
func (a *App) ExportWizardTasks(tasks []manager.UnmanagedMatchTask, format string) (string, error) {
	var addons []domain.Addon
	for _, t := range tasks {
		status := "Unmanaged"
		if t.IsMissingDependency {
			status = "MissingDependency"
		}
		addons = append(addons, domain.Addon{
			Metadata: domain.AddonMetadata{
				Name:        t.Title,
				Author:      t.Author,
				Version:     t.Version,
				Description: t.Description,
			},
			Status:        domain.AddonStatus(status),
			InstalledPath: t.FolderName,
		})
	}

	exporter, err := export.GetExporter(format)
	if err != nil {
		return "", err
	}

	opts := runtime.SaveDialogOptions{
		Title:           "Export Wizard List",
		DefaultFilename: fmt.Sprintf("mundus-wizard-list.%s", format),
		Filters: []runtime.FileFilter{
			{
				DisplayName: exporter.DisplayName(),
				Pattern:     exporter.Extension(),
			},
		},
	}

	savePath, err := runtime.SaveFileDialog(a.ctx, opts)
	if err != nil {
		return "", fmt.Errorf("failed to open save dialog: %w", err)
	}

	if savePath == "" {
		return "", nil // User cancelled
	}

	data, err := exporter.Export(addons)
	if err != nil {
		return "", fmt.Errorf("failed to export tasks: %w", err)
	}

	err = os.WriteFile(savePath, data, 0644)
	if err != nil {
		return "", fmt.Errorf("failed to write export file: %w", err)
	}

	return savePath, nil
}

// QueueImportAddons prompts the user to select an export file and runs the import process in the background queue.
func (a *App) QueueImportAddons() error {
	opts := runtime.OpenDialogOptions{
		Title: "Import Addons",
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Addon Export Files (*.json, *.csv)",
				Pattern:     "*.json;*.csv",
			},
		},
	}

	filePath, err := runtime.OpenFileDialog(a.ctx, opts)
	if err != nil {
		return fmt.Errorf("failed to open file dialog: %w", err)
	}

	if filePath == "" {
		return nil // User cancelled
	}

	if a.queuem == nil {
		return fmt.Errorf("queue manager not initialized")
	}

	logger.Infof("Queueing import from file: %s", filePath)
	a.queuem.Add(queue.TypeImportAddons, "Importing Addons", func(ctx context.Context, setName func(string), progress func(string)) error {
		importaddonPkg, err := importaddon.GetImporter(filePath)
		if err != nil {
			return err
		}

		data, err := os.ReadFile(filePath)
		if err != nil {
			return fmt.Errorf("failed to read import file: %w", err)
		}

		addons, err := importaddonPkg.Import(data)
		if err != nil {
			return fmt.Errorf("failed to parse import file: %w", err)
		}

		queuedCount := 0
		for i, addon := range addons {
			select {
			case <-ctx.Done():
				return fmt.Errorf("cancelled")
			default:
			}

			progress(fmt.Sprintf("[%d/%d] Importing %s...", i+1, len(addons), addon.Metadata.Name))

			if addon.Metadata.ID != "" {
				a.QueueDownload(addon.Metadata.ID)
				queuedCount++
				continue
			}

			// Fallback to fuzzy search if no ID is present
			if addon.Metadata.Name == "" {
				continue
			}

			res, err := a.SearchDependency(addon.Metadata.Name)
			if err != nil || res == nil || len(res.Results) == 0 {
				continue
			}

			idToQueue := res.BestMatchID
			if idToQueue == "" && len(res.Results) == 1 {
				idToQueue = res.Results[0].UIID
			}

			if idToQueue != "" {
				a.QueueDownload(idToQueue)
				queuedCount++
			}
		}

		runtime.EventsEmit(a.ctx, "unmanaged_scan_complete", queuedCount)
		return nil
	})

	return nil
}

// PreviewImportAddons opens a file dialog, parses the selected export file, and
// returns the list of addons contained in it without queuing any installs.
// This allows the frontend to display an import wizard before committing.
func (a *App) PreviewImportAddons() ([]domain.Addon, error) {
	opts := runtime.OpenDialogOptions{
		Title: "Select Addon Export File",
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Addon Export Files (*.json, *.csv)",
				Pattern:     "*.json;*.csv",
			},
		},
	}

	filePath, err := runtime.OpenFileDialog(a.ctx, opts)
	if err != nil {
		return nil, fmt.Errorf("failed to open file dialog: %w", err)
	}

	if filePath == "" {
		return nil, nil // User cancelled
	}

	logger.Infof("Previewing import from file: %s", filePath)

	importer, err := importaddon.GetImporter(filePath)
	if err != nil {
		return nil, err
	}

	data, err := os.ReadFile(filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to read import file: %w", err)
	}

	addons, err := importer.Import(data)
	if err != nil {
		return nil, fmt.Errorf("failed to parse import file: %w", err)
	}

	return addons, nil
}

// QueueImportSelected queues downloads for the given list of addon IDs.
// This is called after the user reviews the import wizard and confirms their selection.
func (a *App) QueueImportSelected(ids []string) error {
	if len(ids) == 0 {
		return nil
	}
	if a.queuem == nil {
		return fmt.Errorf("queue manager not initialized")
	}

	logger.Infof("Queueing import for %d selected addons", len(ids))
	a.queuem.Add(queue.TypeImportAddons, "Importing Addons", func(ctx context.Context, setName func(string), progress func(string)) error {
		for i, id := range ids {
			select {
			case <-ctx.Done():
				return fmt.Errorf("cancelled")
			default:
			}

			progress(fmt.Sprintf("[%d/%d] Queuing %s...", i+1, len(ids), id))
			a.QueueDownload(id)
		}
		return nil
	})

	return nil
}

// ResolveConflict manually links an addon after user selected the correct match.
func (a *App) ResolveConflict(folderName string, matchedID string) error {
	logger.Infof("Resolving conflict for folder '%s' with ID '%s'", folderName, matchedID)
	err := a.LinkUnmanagedAddon(folderName, matchedID)
	if err == nil {
		runtime.EventsEmit(a.ctx, "update-check-finished") // triggers a frontend refresh
	}
	return err
}

// RelinkAllAddons removes mundus.json from all managed addons.
func (a *App) RelinkAllAddons() error {
	installed, err := a.ListInstalledAddons()
	if err != nil {
		return err
	}

	for _, addon := range installed {
		metaPath := filepath.Join(addon.InstalledPath, "mundus.json")
		err := os.Remove(metaPath)
		if err != nil && !os.IsNotExist(err) {
			logger.Errorf("Error removing %s: %v", metaPath, err)
		}
	}

	return nil
}

// QueueUpdateMetadata adds a metadata update task to the background queue.
func (a *App) QueueUpdateMetadata() {
	if a.queuem == nil {
		return
	}
	a.queuem.Add(queue.TypeUpdateMetadata, "Updating Addons Metadata", func(ctx context.Context, setName func(string), progress func(string)) error {
		addonm := a.getAddonManager()
		if addonm == nil {
			return fmt.Errorf("addon manager not initialized")
		}
		_, err := addonm.UpdateAllMetadata(ctx, progress)
		return err
	})
}

// QueueRemove adds a task to remove one or more addons by ID.
func (a *App) QueueRemove(ids []string, removeSavedVars bool) {
	if a.queuem == nil {
		return
	}
	logger.Infof("Queueing removal for %d addons", len(ids))
	a.queuem.Add(queue.TypeRemove, fmt.Sprintf("Removing %d Addons", len(ids)), func(ctx context.Context, setName func(string), progress func(string)) error {
		for i, id := range ids {
			select {
			case <-ctx.Done():
				return fmt.Errorf("cancelled")
			default:
			}
			if addons, err := a.ListInstalledAddons(); err == nil {
				for _, addon := range addons {
					if addon.Metadata.ID == id {
						setName(fmt.Sprintf("[%d/%d] Removing: %s", i+1, len(ids), addon.Metadata.Name))
						break
					}
				}
			}
			progress(fmt.Sprintf("Removing addon ID: %s...", id))
			addonm := a.getAddonManager()
			if addonm == nil {
				return fmt.Errorf("addon manager not initialized")
			}
			if err := addonm.Remove(id, removeSavedVars); err != nil {
				logger.Errorf("Failed to remove addon %s: %v", id, err)
			}
		}
		return nil
	})
}

// SetAddonEnabled enables or disables an addon.
func (a *App) SetAddonEnabled(folderName string, enabled bool) error {
	return a.SetAddonEnabledForScope(folderName, enabled, "", true)
}

// SetAddonEnabledForScope enables or disables an addon within a specific scope.
func (a *App) SetAddonEnabledForScope(folderName string, enabled bool, scope string, syncCharacters bool) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.SetAddonEnabledForScope(folderName, enabled, scope, syncCharacters)
}

// GetDependencyGraph returns the dependency tree and orphaned libraries.
func (a *App) GetDependencyGraph() (domain.DependencyGraph, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return domain.DependencyGraph{}, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetDependencyGraph()
}

// GetOrphanCandidates simulates the removal of the given addon IDs and returns any libraries
// in their dependency tree that would have zero remaining dependents if those addons are uninstalled.
func (a *App) GetOrphanCandidates(addonIDs []string) ([]domain.Addon, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetOrphanCandidates(addonIDs)
}

// AnalyzeLoadImpact calculates heuristic load metrics for all installed addons.
func (a *App) AnalyzeLoadImpact() (map[string]domain.LoadMetrics, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.AnalyzeLoadImpact()
}

// GetErrorLogs retrieves recorded in-game Lua errors.
func (a *App) GetErrorLogs() ([]domain.ErrorLogEntry, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetErrorLogs()
}

// GetHookCollisions retrieves recorded hook conflicts.
func (a *App) GetHookCollisions() ([]domain.HookCollision, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetHookCollisions()
}

// GetRuntimePerformance retrieves recorded runtime performance and frame-spike telemetry from !MundusProfiler.lua.
func (a *App) GetRuntimePerformance() (*domain.RuntimePerformanceData, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetRuntimePerformance()
}

// GetDiagnosticsReport generates a diagnostic report in the requested format ("markdown" or "json").
func (a *App) GetDiagnosticsReport(format string) (string, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return "", fmt.Errorf("addon manager not initialized")
	}
	return addonm.GenerateDiagnosticsReport(format)
}

// SaveDiagnosticsReport opens a save file dialog and saves the diagnostic report.
func (a *App) SaveDiagnosticsReport(format string) (string, error) {
	content, err := a.GetDiagnosticsReport(format)
	if err != nil {
		return "", err
	}

	ext := "md"
	filterName := "Markdown File (*.md)"
	filterPattern := "*.md"
	if strings.ToLower(format) == "json" {
		ext = "json"
		filterName = "JSON File (*.json)"
		filterPattern = "*.json"
	}

	filename := fmt.Sprintf("mundus-diagnostics-%s.%s", time.Now().Format("20060102-150405"), ext)

	opts := runtime.SaveDialogOptions{
		Title:           "Save Diagnostics Report",
		DefaultFilename: filename,
		Filters: []runtime.FileFilter{
			{
				DisplayName: filterName,
				Pattern:     filterPattern,
			},
		},
	}

	savePath, err := runtime.SaveFileDialog(a.ctx, opts)
	if err != nil {
		return "", fmt.Errorf("failed to open save dialog: %w", err)
	}

	if savePath == "" {
		return "", nil // User cancelled
	}

	if err := os.WriteFile(savePath, []byte(content), 0644); err != nil {
		return "", fmt.Errorf("failed to write diagnostics file: %w", err)
	}

	return savePath, nil
}

// ClearErrorLogs clears recorded error logs from !MundusReporter.lua.
func (a *App) ClearErrorLogs() error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.ClearErrorLogs()
}

// ClearHookCollisions clears recorded hook collisions from !MundusInspector.lua.
func (a *App) ClearHookCollisions() error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.ClearHookCollisions()
}

// ClearRuntimePerformance clears recorded runtime telemetry from !MundusProfiler.lua while preserving load times and settings.
func (a *App) ClearRuntimePerformance() error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.ClearRuntimePerformance()
}

// QueueReinstall adds a reinstall task to the background queue.
func (a *App) QueueReinstall(id string, removeSavedVars bool) {
	if a.queuem == nil {
		return
	}
	logger.Infof("Queueing reinstall for addon: %s", id)
	a.queuem.AddWithTarget(queue.TypeReinstall, id, fmt.Sprintf("Reinstalling Addon: %s", id), func(ctx context.Context, setName func(string), progress func(string)) error {
		addonm := a.getAddonManager()
		if addonm == nil {
			return fmt.Errorf("addon manager not initialized")
		}
		progress("Removing old version...")
		err := addonm.Remove(id, removeSavedVars)
		if err != nil && !os.IsNotExist(err) {
			return fmt.Errorf("failed to remove existing addon: %w", err)
		}
		progress("Installing new version...")
		meta, err := addonm.Install(id)
		if meta != nil && meta.Name != "" {
			setName("Reinstalling: " + meta.Name)
		}
		return err
	})
}

// OpenLocalFolder opens the addon's installation directory in the OS file explorer.
func (a *App) OpenLocalFolder(folderName string) error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	addonDir := filepath.Join(cfg.AddonPath, folderName)

	return browser.OpenFile(addonDir)
}

// QueueUpdateCheck adds a task to the queue to check all addons for updates.
// It emits "update-found" events for each update discovered, and a final
// "updates-ready" event with the complete list when the scan is done.
func (a *App) QueueUpdateCheck(force bool) error {
	if a.queuem == nil {
		return fmt.Errorf("queue manager not initialized")
	}
	logger.Infof("Queueing update check (force: %v)", force)
	if force {
		if addonm := a.getAddonManager(); addonm != nil {
			addonm.ClearCache()
		}
	}
	a.queuem.Add(queue.TypeUpdateCheck, "Checking for Updates", func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Starting update check...")
		addonm := a.getAddonManager()
		if addonm == nil {
			return fmt.Errorf("addon manager not initialized")
		}
		if force {
			addonm.ClearCache()
		}
		installed, err := a.ListInstalledAddons()
		if err != nil {
			return err
		}

		cfg, _ := a.storer.GetConfig()
		concurrency := cfg.QueueConcurrentUpdateChecks
		if concurrency <= 0 {
			concurrency = 3
		}

		ignoredMap := make(map[string]bool)
		for _, inst := range installed {
			if inst.Metadata.Ignored {
				ignoredMap[inst.Metadata.ID] = true
			}
		}

		var updatesFound int32
		var checkedCount int32
		totalToCheck := 0

		var toCheck []manager.Addon
		for _, addon := range installed {
			if addon.Status == "Unmanaged" || addon.Metadata.ID == "" || ignoredMap[addon.Metadata.ID] {
				continue
			}
			toCheck = append(toCheck, addon)
		}
		totalToCheck = len(toCheck)

		addonChan := make(chan manager.Addon, len(toCheck))
		for _, addon := range toCheck {
			addonChan <- addon
		}
		close(addonChan)

		numWorkers := concurrency
		if numWorkers > len(toCheck) {
			numWorkers = len(toCheck)
		}

		// Collect all discovered updates so we can emit a final consolidated event.
		var updatesMu sync.Mutex
		allUpdates := make([]domain.AddonMetadata, 0)

		var wg sync.WaitGroup
		for w := 0; w < numWorkers; w++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for addon := range addonChan {
					select {
					case <-ctx.Done():
						return
					default:
					}

					mgr := a.getAddonManager()
					if mgr == nil {
						return
					}
					update, err := mgr.CheckUpdateForAddon(addon)
					curr := atomic.AddInt32(&checkedCount, 1)

					statusMsg := ""
					if err != nil {
						statusMsg = fmt.Sprintf(" (Error: %v)", err)
					} else if update != nil {
						atomic.AddInt32(&updatesFound, 1)
						runtime.EventsEmit(a.ctx, "update-found", update)
						statusMsg = " (Update available!)"
						updatesMu.Lock()
						allUpdates = append(allUpdates, *update)
						updatesMu.Unlock()
					}

					progress(fmt.Sprintf("[%d/%d] Checked %s%s", curr, totalToCheck, addon.Metadata.Name, statusMsg))
				}
			}()
		}

		wg.Wait()

		// Deduplicate updates by ID before emitting
		dedupedUpdates := []manager.AddonMetadata{}
		seenIDs := make(map[string]bool)
		for _, u := range allUpdates {
			if !seenIDs[u.ID] {
				seenIDs[u.ID] = true
				dedupedUpdates = append(dedupedUpdates, u)
			}
		}
		allUpdates = dedupedUpdates

		logger.Infof("Finished update check. Found %d updates.", len(allUpdates))

		// Update timestamp in config
		if cfg, err := a.storer.GetConfig(); err == nil {
			cfg.LastUpdateCheck = time.Now().Format(time.RFC3339)
			a.storer.SaveConfig(cfg)
		}

		// Emit a consolidated event with the full updates list so the frontend
		// can reliably set its state even if individual "update-found" events
		// arrived before listeners were ready.
		runtime.EventsEmit(a.ctx, "updates-ready", allUpdates)
		runtime.EventsEmit(a.ctx, "update-check-finished")
		progress(fmt.Sprintf("Finished. Found %d updates.", updatesFound))
		return nil
	})
	return nil
}

// IgnoreUpdate sets the ignored flag for an addon.
func (a *App) IgnoreUpdate(id string, ignore bool) error {
	addons, err := a.ListInstalledAddons()
	if err != nil {
		return err
	}
	for _, addon := range addons {
		if addon.Metadata.ID == id {
			addon.Metadata.Ignored = ignore
			return a.storer.UpdateAddonMetadata(addon)
		}
	}
	return fmt.Errorf("addon with id %s not found", id)
}

// UpdateAllAddons queues downloads for all available updates.
func (a *App) UpdateAllAddons(ids []string) error {
	for _, id := range ids {
		if id != "" {
			a.QueueDownload(id)
		}
	}
	return nil
}

// CancelTask cancels a queued or running task by ID.
func (a *App) CancelTask(id string) error {
	if a.queuem == nil {
		return fmt.Errorf("queue manager not initialized")
	}
	return a.queuem.CancelTask(id)
}

// QueueDownload adds a download task to the background queue.
func (a *App) QueueDownload(urlOrID string) error {
	if a.queuem == nil {
		return fmt.Errorf("queue manager not initialized")
	}
	id := manager.ParseAddonID(urlOrID)
	if id == "" {
		return fmt.Errorf("invalid addon URL or ID")
	}

	a.queuem.AddWithTarget(queue.TypeDownload, id, fmt.Sprintf("Download ID: %s", id), func(ctx context.Context, setName func(string), progress func(string)) error {
		select {
		case <-ctx.Done():
			return fmt.Errorf("cancelled")
		default:
		}

		addonm := a.getAddonManager()
		if addonm == nil {
			return fmt.Errorf("addon manager not initialized")
		}
		progress("Starting download...")
		meta, err := addonm.Install(id)
		if meta != nil && meta.Name != "" {
			setName("Downloading: " + meta.Name)
		}
		return err
	})
	return nil
}

// QueueAutoLink adds an auto-link batch task to the background queue.
func (a *App) QueueAutoLink() {
	if a.queuem == nil {
		return
	}
	a.queuem.Add(queue.TypeAutoLink, "Auto-linking Addons", func(ctx context.Context, setName func(string), progress func(string)) error {
		addonm := a.getAddonManager()
		if addonm == nil {
			return fmt.Errorf("addon manager not initialized")
		}
		cfg, _ := a.storer.GetConfig()
		concurrency := cfg.QueueConcurrentAutoLinks
		if concurrency <= 0 {
			concurrency = 3
		}
		delay := cfg.QueueUpdateCheckDelayMs
		if delay <= 0 {
			delay = 1000
		}

		resolved, err := addonm.AutoLinkUnmanaged(ctx, concurrency, delay, progress)
		if err != nil && err.Error() != "cancelled" {
			return err
		}

		if resolved > 0 {
			progress(fmt.Sprintf("Successfully linked %d addons", resolved))
		} else {
			progress("No matching addons found")
		}
		return nil
	})
}

// QueueAnalyzeUnmanaged adds an async task to analyze unmanaged addons and emits the results.
func (a *App) QueueAnalyzeUnmanaged() {
	if a.queuem == nil {
		return
	}
	a.queuem.Add(queue.TypeAnalyzeUnmanaged, "Analyzing Unmanaged Addons", func(ctx context.Context, setName func(string), progress func(string)) error {
		addonm := a.getAddonManager()
		if addonm == nil {
			return fmt.Errorf("addon manager not initialized")
		}
		cfg, _ := a.storer.GetConfig()
		concurrency := cfg.QueueConcurrentAutoLinks
		if concurrency <= 0 {
			concurrency = 3
		}
		delay := cfg.QueueUpdateCheckDelayMs
		if delay <= 0 {
			delay = 1000
		}

		progress("Starting analysis...")
		tasks, err := addonm.AnalyzeUnmanaged(ctx, concurrency, delay, progress)
		if err != nil && err.Error() != "cancelled" {
			return err
		}

		runtime.EventsEmit(a.ctx, "analyze-unmanaged-complete", tasks)
		progress(fmt.Sprintf("Found %d unmanaged addons needing resolution", len(tasks)))
		return nil
	})
}

// QueueResolveDependencies adds an async task to find and download missing dependencies.
func (a *App) QueueResolveDependencies(deps []string) {
	if a.queuem == nil {
		return
	}
	a.queuem.Add(queue.TypeResolveDependencies, "Resolving Dependencies", func(ctx context.Context, setName func(string), progress func(string)) error {
		var resolvedCount, errorCount int
		var tasks []manager.UnmanagedMatchTask

		for i, dep := range deps {
			select {
			case <-ctx.Done():
				return fmt.Errorf("cancelled")
			default:
			}

			progress(fmt.Sprintf("[%d/%d] Resolving %s...", i+1, len(deps), dep))
			res, err := a.SearchDependency(dep)
			if err != nil || res == nil || len(res.Results) == 0 {
				errorCount++
				tasks = append(tasks, manager.UnmanagedMatchTask{
					FolderName:          dep,
					Title:               dep,
					IsMissingDependency: true,
				})
				continue
			}

			idToInstall := res.BestMatchID
			if idToInstall == "" && len(res.Results) == 1 {
				idToInstall = res.Results[0].UIID
			}

			if idToInstall != "" {
				a.QueueDownload(idToInstall)
				resolvedCount++
			} else {
				// Multiple matches, no clear best match
				errorCount++
				var topMatches []manager.MatchScore
				for _, r := range res.Results {
					topMatches = append(topMatches, manager.MatchScore{
						Addon: r,
						Ratio: 0.8, // arbitrary confidence for UI
					})
				}
				tasks = append(tasks, manager.UnmanagedMatchTask{
					FolderName:          dep,
					Title:               dep,
					Matches:             topMatches,
					IsMissingDependency: true,
				})
			}
		}

		if len(tasks) > 0 {
			runtime.EventsEmit(a.ctx, "analyze-unmanaged-complete", tasks)
		}

		progress(fmt.Sprintf("Finished. Queued %d downloads (%d unresolved).", resolvedCount, errorCount))
		return nil
	})
}

// getB2AddonCredentials retrieves B2 addon read credentials from environment or wails.json.
func (a *App) getB2AddonCredentials() (string, string) {
	keyID := os.Getenv("B2_ADDON_READ_KEY_ID")
	appKey := os.Getenv("B2_ADDON_READ_APP_KEY")

	if keyID != "" && appKey != "" {
		return keyID, appKey
	}

	var config struct {
		Info struct {
			B2AddonReadKeyId  string `json:"b2AddonReadKeyId"`
			B2AddonReadAppKey string `json:"b2AddonReadAppKey"`
		} `json:"info"`
	}
	if err := json.Unmarshal(wailsJSON, &config); err == nil {
		if keyID == "" {
			keyID = config.Info.B2AddonReadKeyId
		}
		if appKey == "" {
			appKey = config.Info.B2AddonReadAppKey
		}
	}
	return keyID, appKey
}

// newMundusProvider initializes a Mundus provider with B2 read credentials.
func (a *App) newMundusProvider() *mundus.MundusProvider {
	keyID, appKey := a.getB2AddonCredentials()
	return mundus.NewMundusProvider(keyID, appKey)
}

// FollowAuthor adds an author to the followed authors list in local config.
func (a *App) FollowAuthor(providerName string, authorName string) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.FollowAuthor(providerName, authorName)
}

// UnfollowAuthor removes an author from the followed authors list in local config.
func (a *App) UnfollowAuthor(providerName string, authorName string) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.UnfollowAuthor(providerName, authorName)
}

// GetFollowedAuthors retrieves the list of followed authors.
func (a *App) GetFollowedAuthors() ([]domain.FollowedAuthor, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetFollowedAuthors()
}

// GetAuthorAddons retrieves all addons published by the author across linked providers.
func (a *App) GetAuthorAddons(providerName string, authorName string) ([]domain.AddonMetadata, error) {
	addonm := a.getAddonManager()
	if addonm == nil {
		return nil, fmt.Errorf("addon manager not initialized")
	}
	return addonm.GetAuthorAddons(providerName, authorName)
}

// LinkAuthors manually links multiple provider-scoped author names together under an alias.
func (a *App) LinkAuthors(alias string, authors []domain.FollowedAuthor) error {
	addonm := a.getAddonManager()
	if addonm == nil {
		return fmt.Errorf("addon manager not initialized")
	}
	return addonm.LinkAuthors(alias, authors)
}

// === Social Layer Wails Methods ===

func (a *App) resolveSocialToken() string {
	if a.storer == nil {
		return ""
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return ""
	}
	if cfg.AccountSessionToken != "" && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
		return cfg.AccountSessionToken
	}
	return cfg.SocialToken
}

func (a *App) getSocialClient() *social.Client {
	a.mu.Lock()
	defer a.mu.Unlock()
	var token string
	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil {
			token = cfg.SocialToken
		}
	}
	if a.socialc == nil {
		a.socialc = social.NewClient(token)
		a.socialc.SetTokenProvider(a.resolveSocialToken)
		a.socialc.SetOnUnauthorized(a.handleSocialAccountRevoked)
		if a.storer != nil {
			a.socialc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, a.storer, privacy.ServiceSocialSharing))
		}
	} else if token != "" {
		a.socialc.SetToken(token)
	}
	return a.socialc
}

func (a *App) requireSocialEnabled() (store.Config, error) {
	if a.storer == nil {
		return store.Config{}, fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return store.Config{}, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceSocialSharing); err != nil {
		return cfg, fmt.Errorf("social sharing is disabled in privacy settings: %w", err)
	}
	if cfg.SocialToken == "" && !(cfg.AccountSessionToken != "" && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount)) {
		return cfg, fmt.Errorf("social token not configured")
	}
	return cfg, nil
}

// RegisterSocialProfile registers a new @handle on the social network.
func (a *App) RegisterSocialProfile(handle, displayName, email, privacyMode, discoverabilityMode, sharingMode string) (*social.UserProfile, error) {
	c := a.getSocialClient()
	res, err := c.RegisterProfile(handle, displayName, email, privacyMode, discoverabilityMode, sharingMode)
	if err != nil {
		return nil, err
	}

	// Persist to local config
	cfg, err := a.storer.GetConfig()
	if err == nil {
		cfg.SocialUserID = res.User.ID
		cfg.SocialHandle = res.User.Handle
		cfg.SocialDisplayName = res.User.DisplayName
		cfg.SocialEmail = res.User.Email
		cfg.SocialEmailVerified = res.User.EmailVerified
		cfg.SocialToken = res.Token
		cfg.SocialPrivacyMode = res.User.PrivacyMode
		cfg.SocialDiscoverability = res.User.DiscoverabilityMode
		cfg.SocialSharingPrivacy = res.User.SharingMode
		cfg.SocialEnabled = true
		cfg.SocialProfileResetNotice = false
		_ = a.storer.SaveConfig(cfg)
	}

	// Start stream manager
	a.startSocialStream(cfg)

	return &res.User, nil
}

// UpdateSocialProfile updates user profile information on the social network.
func (a *App) UpdateSocialProfile(handle, displayName, email, privacyMode, discoverabilityMode, sharingMode string) (*social.UserProfile, error) {
	c := a.getSocialClient()
	prof, err := c.UpdateMyProfile(handle, displayName, email, privacyMode, discoverabilityMode, sharingMode)
	if err != nil {
		return nil, err
	}

	cfg, err := a.storer.GetConfig()
	if err == nil {
		cfg.SocialHandle = prof.Handle
		cfg.SocialDisplayName = prof.DisplayName
		cfg.SocialEmail = prof.Email
		cfg.SocialEmailVerified = prof.EmailVerified
		cfg.SocialPrivacyMode = prof.PrivacyMode
		cfg.SocialDiscoverability = prof.DiscoverabilityMode
		cfg.SocialSharingPrivacy = prof.SharingMode
		_ = a.storer.SaveConfig(cfg)
	}

	return prof, nil
}

// RequestSocialAccountRecovery requests a 6-digit email recovery code.
func (a *App) RequestSocialAccountRecovery(identifier string) error {
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceSocialSharing); err != nil {
		return fmt.Errorf("social sharing is disabled in privacy settings: %w", err)
	}
	c := a.getSocialClient()
	return c.RequestAccountRecovery(identifier)
}

// VerifySocialAccountRecovery verifies the 6-digit email recovery code, saves the recovered profile & rotated token into config, and starts the real-time stream.
func (a *App) VerifySocialAccountRecovery(identifier, code string) (*social.UserProfile, error) {
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceSocialSharing); err != nil {
		return nil, fmt.Errorf("social sharing is disabled in privacy settings: %w", err)
	}
	c := a.getSocialClient()
	res, err := c.VerifyAccountRecovery(identifier, code)
	if err != nil {
		return nil, err
	}

	cfg.SocialUserID = res.User.ID
	cfg.SocialHandle = res.User.Handle
	cfg.SocialDisplayName = res.User.DisplayName
	cfg.SocialEmail = res.User.Email
	cfg.SocialEmailVerified = res.User.EmailVerified
	cfg.SocialToken = res.Token
	cfg.SocialPrivacyMode = res.User.PrivacyMode
	cfg.SocialDiscoverability = res.User.DiscoverabilityMode
	cfg.SocialSharingPrivacy = res.User.SharingMode
	cfg.SocialEnabled = true
	cfg.SocialProfileResetNotice = false
	_ = a.storer.SaveConfig(cfg)

	c.SetToken(res.Token)
	a.startSocialStream(cfg)

	return &res.User, nil
}

// ImportSocialRecoveryKey restores a user account using a portable recovery key or raw bearer token.
func (a *App) ImportSocialRecoveryKey(recoveryKey string) (*social.UserProfile, error) {
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceSocialSharing); err != nil {
		return nil, fmt.Errorf("social sharing is disabled in privacy settings: %w", err)
	}

	_, token, err := social.ParseRecoveryKey(recoveryKey)
	if err != nil {
		return nil, err
	}

	c := a.getSocialClient()
	origToken := cfg.SocialToken
	c.SetToken(token)

	prof, err := c.GetMyProfile()
	if err != nil {
		c.SetToken(origToken)
		return nil, fmt.Errorf("invalid recovery key or revoked account: %w", err)
	}

	cfg.SocialUserID = prof.ID
	cfg.SocialHandle = prof.Handle
	cfg.SocialDisplayName = prof.DisplayName
	cfg.SocialEmail = prof.Email
	cfg.SocialEmailVerified = prof.EmailVerified
	cfg.SocialToken = token
	cfg.SocialPrivacyMode = prof.PrivacyMode
	cfg.SocialDiscoverability = prof.DiscoverabilityMode
	cfg.SocialSharingPrivacy = prof.SharingMode
	cfg.SocialEnabled = true
	cfg.SocialProfileResetNotice = false
	_ = a.storer.SaveConfig(cfg)

	a.startSocialStream(cfg)
	return prof, nil
}

// ExportSocialRecoveryKey exports the current user's social identity as a portable recovery key.
func (a *App) ExportSocialRecoveryKey() (string, error) {
	cfg, err := a.requireSocialEnabled()
	if err != nil {
		return "", err
	}
	if cfg.SocialToken == "" || cfg.SocialHandle == "" {
		return "", fmt.Errorf("no social account configured")
	}
	return social.FormatRecoveryKey(cfg.SocialHandle, cfg.SocialToken), nil
}

// LogoutSocialProfile signs this device out of its social handle without revoking other devices.
func (a *App) LogoutSocialProfile() error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err == nil && cfg.SocialToken != "" && privacy.IsEnabled(cfg, privacy.ServiceSocialSharing) {
		c := a.getSocialClient()
		c.SetOnUnauthorized(nil)
		_ = c.Logout()
		c.SetOnUnauthorized(a.handleSocialAccountRevoked)
	}

	a.mu.Lock()
	if a.socials != nil {
		a.socials.Stop()
		a.socials = nil
	}
	if a.socialc != nil {
		a.socialc.SetToken("")
	}
	a.mu.Unlock()

	if err == nil {
		cfg.SocialUserID = ""
		cfg.SocialHandle = ""
		cfg.SocialDisplayName = ""
		cfg.SocialEmail = ""
		cfg.SocialEmailVerified = false
		cfg.SocialToken = ""
		cfg.SocialProfileResetNotice = false
		_ = a.storer.SaveConfig(cfg)
	}
	return nil
}

// RotateSocialRecoveryKey rotates the master social bearer token across all devices and returns the new portable recovery key.
func (a *App) RotateSocialRecoveryKey() (string, error) {
	cfg, err := a.requireSocialEnabled()
	if err != nil {
		return "", err
	}
	c := a.getSocialClient()
	res, err := c.RotateToken()
	if err != nil {
		return "", err
	}
	if res.Token == "" {
		return "", fmt.Errorf("server did not return a rotated token")
	}

	cfg.SocialToken = res.Token
	if cfg.BackupEncryptionEnabled && cfg.BackupVaultKey != "" {
		if updatedHdr, wErr := backup.WrapVaultKey(cfg.BackupVaultKey, "", res.Token); wErr == nil && updatedHdr != "" {
			// Preserve existing passphrase slot if present while updating recovery key slot
			var existingHdr backup.EnvelopeHeader
			var newHdr backup.EnvelopeHeader
			if json.Unmarshal([]byte(cfg.BackupEnvelopeHeader), &existingHdr) == nil && json.Unmarshal([]byte(updatedHdr), &newHdr) == nil {
				existingHdr.RecoveryKeySlot = newHdr.RecoveryKeySlot
				if merged, mErr := json.Marshal(existingHdr); mErr == nil {
					cfg.BackupEnvelopeHeader = string(merged)
				}
			}
		}
	}
	if err := a.storer.SaveConfig(cfg); err != nil {
		return "", err
	}
	c.SetToken(res.Token)
	a.startSocialStream(cfg)
	return social.FormatRecoveryKey(cfg.SocialHandle, res.Token), nil
}

// RequestSocialEmailVerification requests an email verification code for the current user.
func (a *App) RequestSocialEmailVerification() error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return err
	}
	c := a.getSocialClient()
	return c.RequestEmailVerification()
}

// ConfirmSocialEmailVerification confirms email verification with the provided 6-digit code.
func (a *App) ConfirmSocialEmailVerification(code string) error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return err
	}
	c := a.getSocialClient()
	if err := c.ConfirmEmailVerification(code); err != nil {
		return err
	}
	if cfg, err := a.storer.GetConfig(); err == nil {
		cfg.SocialEmailVerified = true
		_ = a.storer.SaveConfig(cfg)
	}
	return nil
}

// RefreshSocialProfile fetches the latest profile from the social network and syncs local configuration.
func (a *App) RefreshSocialProfile() (*social.UserProfile, error) {
	if _, err := a.requireSocialEnabled(); err != nil {
		return nil, err
	}
	c := a.getSocialClient()
	prof, err := c.GetMyProfile()
	if err != nil {
		return nil, err
	}
	if cfg, err := a.storer.GetConfig(); err == nil {
		cfg.SocialHandle = prof.Handle
		cfg.SocialDisplayName = prof.DisplayName
		cfg.SocialEmail = prof.Email
		cfg.SocialEmailVerified = prof.EmailVerified
		cfg.SocialPrivacyMode = prof.PrivacyMode
		cfg.SocialDiscoverability = prof.DiscoverabilityMode
		cfg.SocialSharingPrivacy = prof.SharingMode
		_ = a.storer.SaveConfig(cfg)
	}
	return prof, nil
}

// SearchSocialUsers searches for users by @handle, email, or user ID.
func (a *App) SearchSocialUsers(query string) ([]social.UserSearchResult, error) {
	if _, err := a.requireSocialEnabled(); err != nil {
		return []social.UserSearchResult{}, nil
	}
	c := a.getSocialClient()
	return c.SearchUsers(query)
}

// SendSocialShare dispatches a single addon or an addon list to another user.
func (a *App) SendSocialShare(recipientID, kind, addonID string, addonIDs []string, message string) (*social.SocialNotification, error) {
	if _, err := a.requireSocialEnabled(); err != nil {
		return nil, fmt.Errorf("social sharing is disabled in privacy settings: %w", err)
	}
	c := a.getSocialClient()
	return c.SendShare(social.ShareRequest{
		RecipientID: recipientID,
		Kind:        kind,
		AddonID:     addonID,
		AddonIDs:    addonIDs,
		Message:     message,
	})
}

// GetSocialNotifications fetches incoming shared addons and notifications.
func (a *App) GetSocialNotifications() ([]social.SocialNotification, error) {
	if _, err := a.requireSocialEnabled(); err != nil {
		return []social.SocialNotification{}, nil
	}
	c := a.getSocialClient()
	return c.GetNotifications()
}

// UpdateSocialNotificationStatus updates notification status ("read", "installed", "dismissed").
func (a *App) UpdateSocialNotificationStatus(id, status string) error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return err
	}
	c := a.getSocialClient()
	return c.UpdateNotificationStatus(id, status)
}

// DeleteSocialNotification removes a notification from the inbox.
func (a *App) DeleteSocialNotification(id string) error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return err
	}
	c := a.getSocialClient()
	return c.DeleteNotification(id)
}

// GetSocialFriends fetches friends, incoming/outgoing requests, and blocked users.
func (a *App) GetSocialFriends() (*social.FriendsOverview, error) {
	if _, err := a.requireSocialEnabled(); err != nil {
		return &social.FriendsOverview{}, nil
	}
	c := a.getSocialClient()
	return c.GetFriendsOverview()
}

// SendSocialFriendRequest dispatches an invitation to another user.
func (a *App) SendSocialFriendRequest(targetUserID string) error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return fmt.Errorf("social sharing is disabled in privacy settings: %w", err)
	}
	c := a.getSocialClient()
	return c.SendFriendRequest(targetUserID)
}

// RespondSocialFriendRequest accepts or declines an incoming friend request.
func (a *App) RespondSocialFriendRequest(requesterID string, accept bool) error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return err
	}
	c := a.getSocialClient()
	return c.RespondFriendRequest(requesterID, accept)
}

// RemoveSocialFriend removes a user from the friends list.
func (a *App) RemoveSocialFriend(friendID string) error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return err
	}
	c := a.getSocialClient()
	return c.RemoveFriend(friendID)
}

// BlockSocialUser blocks a user.
func (a *App) BlockSocialUser(targetUserID string) error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return err
	}
	c := a.getSocialClient()
	return c.BlockUser(targetUserID)
}

// UnblockSocialUser unblocks a user.
func (a *App) UnblockSocialUser(targetUserID string) error {
	if _, err := a.requireSocialEnabled(); err != nil {
		return err
	}
	c := a.getSocialClient()
	return c.UnblockUser(targetUserID)
}

// === Privacy & External Services Wails Methods ===

// GetPrivacyDefinitions returns all registered privacy service definitions.
func (a *App) GetPrivacyDefinitions() []privacy.ServiceDefinition {
	return privacy.AllServices()
}

// CheckPrivacyService returns true if the specified service is enabled in configuration.
func (a *App) CheckPrivacyService(serviceID string) bool {
	if a.storer == nil {
		return false
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return false
	}
	return privacy.IsEnabled(cfg, privacy.ServiceID(serviceID))
}

// === Weekly Reset & Vendor Tracker Wails Methods ===

// GetWeeklyVendors returns the current status, rotations, and watchlist matching.
func (a *App) GetWeeklyVendors(forceRefresh bool) (*vendors.WeeklyVendorsResponse, error) {
	if a.vendorm == nil {
		if a.storer != nil {
			a.vendorm = vendors.NewManager(a.storer)
		} else {
			return nil, fmt.Errorf("storage not initialized")
		}
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return a.vendorm.GetWeeklyVendors(ctx, forceRefresh)
}

// GetVendorHistory returns rotation history for a specific vendor.
func (a *App) GetVendorHistory(vendorID string, page int) ([]vendors.VendorViewRotation, error) {
	if a.vendorm == nil {
		if a.storer != nil {
			a.vendorm = vendors.NewManager(a.storer)
		} else {
			return nil, fmt.Errorf("storage not initialized")
		}
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return a.vendorm.GetVendorHistory(ctx, esovendors.VendorID(vendorID), page)
}

// GetVendorItemDetails returns tooltip details for an item URL.
func (a *App) GetVendorItemDetails(itemURL string) (*esovendors.VendorItemDetails, error) {
	if a.vendorm == nil {
		if a.storer != nil {
			a.vendorm = vendors.NewManager(a.storer)
		} else {
			return nil, fmt.Errorf("storage not initialized")
		}
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return a.vendorm.GetItemDetails(ctx, itemURL)
}

// GetVendorWatchlist returns all active watchlist items.
func (a *App) GetVendorWatchlist() ([]domain.VendorWatchItem, error) {
	if a.vendorm == nil {
		if a.storer != nil {
			a.vendorm = vendors.NewManager(a.storer)
		} else {
			return nil, fmt.Errorf("storage not initialized")
		}
	}
	return a.vendorm.GetWatchlist()
}

// AddVendorWatchItem adds a pattern to the watchlist.
func (a *App) AddVendorWatchItem(pattern string, vendorID string) ([]domain.VendorWatchItem, error) {
	if a.vendorm == nil {
		if a.storer != nil {
			a.vendorm = vendors.NewManager(a.storer)
		} else {
			return nil, fmt.Errorf("storage not initialized")
		}
	}
	return a.vendorm.AddWatchItem(pattern, vendorID)
}

// RemoveVendorWatchItem removes an item from the watchlist.
func (a *App) RemoveVendorWatchItem(idOrPattern string) ([]domain.VendorWatchItem, error) {
	if a.vendorm == nil {
		if a.storer != nil {
			a.vendorm = vendors.NewManager(a.storer)
		} else {
			return nil, fmt.Errorf("storage not initialized")
		}
	}
	return a.vendorm.RemoveWatchItem(idOrPattern)
}

// ToggleManualItemOwnership toggles manual ownership state for a vendor item.
func (a *App) ToggleManualItemOwnership(itemName string, owned bool) error {
	if a.vendorm == nil {
		if a.storer != nil {
			a.vendorm = vendors.NewManager(a.storer)
		} else {
			return fmt.Errorf("storage not initialized")
		}
	}
	return a.vendorm.ToggleManualItemOwnership(itemName, owned)
}

// ExportAdvisorVendorData exports the latest weekly vendor snapshot into Mundus Advisor's
// Data/WeeklyResetOverride.lua file inside the configured ESO AddOns directory.
func (a *App) ExportAdvisorVendorData() (string, error) {
	if a.vendorm == nil {
		if a.storer != nil {
			a.vendorm = vendors.NewManager(a.storer)
		} else {
			return "", fmt.Errorf("storage not initialized")
		}
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return a.vendorm.ExportAdvisorData(ctx, "", false)
}


// CheckService is an alias for CheckPrivacyService.
func (a *App) CheckService(serviceID string) bool {
	return a.CheckPrivacyService(serviceID)
}

// MCPStatus describes the runtime status and configuration of the local MCP integration.
type MCPStatus struct {
	Running     bool   `json:"running"`
	Endpoint    string `json:"endpoint"`
	Port        int    `json:"port"`
	AllowWrites bool   `json:"allow_writes"`
	CLIPath     string `json:"cli_path"`
	ToolCount   int    `json:"tool_count"`
	LastError   string `json:"last_error"`
}

func generateMCPToken() (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}

func (a *App) buildMCPServer(allowWrites bool) *mcp.Server {
	return mcp.NewServer(mcp.Dependencies{
		Store:          a.storer,
		AddonManager:   a.getAddonManager(),
		ProfileManager: a.profilem,
		BackupManager:  a.backupm,
		VendorManager:  a.vendorm,
		AppVersion:     a.GetVersion(),
	}, mcp.Options{
		AllowWrites: allowWrites,
	})
}

func (a *App) stopMCPServer() {
	a.mu.Lock()
	srv := a.mcpHTTP
	a.mcpHTTP = nil
	a.mcpLastErr = ""
	a.mu.Unlock()

	if srv != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	}
}

func (a *App) syncMCPServer(cfg store.Config) {
	a.stopMCPServer()

	if !cfg.MCPHTTPEnabled {
		return
	}

	port := cfg.MCPHTTPPort
	if port <= 0 || port > 65535 {
		port = 48321
	}

	token := strings.TrimSpace(cfg.MCPAuthToken)
	if token == "" {
		a.mu.Lock()
		a.mcpLastErr = "MCP HTTP auth token is missing"
		a.mu.Unlock()
		return
	}

	mcpSrv := a.buildMCPServer(cfg.MCPAllowWrites)
	httpSrv, err := mcp.NewHTTPServer(mcp.HTTPConfig{
		Addr:   fmt.Sprintf("127.0.0.1:%d", port),
		Token:  token,
		Server: mcpSrv,
	})
	if err != nil {
		logger.Errorf("Failed to initialize MCP HTTP server: %v", err)
		a.mu.Lock()
		a.mcpLastErr = err.Error()
		a.mu.Unlock()
		return
	}

	if err := httpSrv.Start(); err != nil {
		logger.Errorf("Failed to start MCP HTTP server on 127.0.0.1:%d: %v", port, err)
		a.mu.Lock()
		a.mcpLastErr = err.Error()
		a.mu.Unlock()
		return
	}

	logger.Infof("Started local MCP HTTP server at %s (allow_writes=%v)", httpSrv.Endpoint(), cfg.MCPAllowWrites)
	a.mu.Lock()
	a.mcpHTTP = httpSrv
	a.mcpLastErr = ""
	a.mu.Unlock()
}

func (a *App) resolveMCPCLIPath() string {
	exeName := "mundus-cli"
	if goruntime.GOOS == "windows" {
		exeName = "mundus-cli.exe"
	}
	if exePath, err := os.Executable(); err == nil && exePath != "" {
		candidate := filepath.Join(filepath.Dir(exePath), exeName)
		if info, statErr := os.Stat(candidate); statErr == nil && !info.IsDir() {
			return candidate
		}
	}
	if found, err := exec.LookPath(exeName); err == nil && found != "" {
		return found
	}
	return "mundus-cli"
}

// GetMCPStatus returns the live runtime state of the local MCP HTTP server and stdio CLI metadata.
func (a *App) GetMCPStatus() MCPStatus {
	var cfg store.Config
	if a.storer != nil {
		if c, err := a.storer.GetConfig(); err == nil {
			cfg = c
		}
	}

	port := cfg.MCPHTTPPort
	if port <= 0 {
		port = 48321
	}

	a.mu.RLock()
	httpSrv := a.mcpHTTP
	lastErr := a.mcpLastErr
	a.mu.RUnlock()

	running := httpSrv != nil
	endpoint := ""
	if running {
		endpoint = httpSrv.Endpoint()
		if boundPort := httpSrv.Port(); boundPort > 0 {
			port = boundPort
		}
	} else if cfg.MCPHTTPEnabled {
		endpoint = fmt.Sprintf("http://127.0.0.1:%d/mcp", port)
	}

	toolCount := mcp.NewServer(mcp.Dependencies{}, mcp.Options{AllowWrites: cfg.MCPAllowWrites}).ToolCount()

	return MCPStatus{
		Running:     running,
		Endpoint:    endpoint,
		Port:        port,
		AllowWrites: cfg.MCPAllowWrites,
		CLIPath:     a.resolveMCPCLIPath(),
		ToolCount:   toolCount,
		LastError:   lastErr,
	}
}

// GetMCPClientConfig returns a ready-to-paste JSON snippet for "claude", "gemini", or "http".
func (a *App) GetMCPClientConfig(client string) (string, error) {
	if a.storer == nil {
		return "", fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return "", err
	}

	status := a.GetMCPStatus()
	endpoint := status.Endpoint
	if endpoint == "" {
		endpoint = fmt.Sprintf("http://127.0.0.1:%d/mcp", status.Port)
	}

	return mcp.GenerateClientConfig(client, mcp.ConfigTemplateOptions{
		CLIPath:     status.CLIPath,
		Context:     a.storer.GetActiveContext(),
		AllowWrites: cfg.MCPAllowWrites,
		Endpoint:    endpoint,
		Token:       cfg.MCPAuthToken,
	})
}

// RegenerateMCPToken rotates the local MCP HTTP Bearer token, persists it, and restarts the server if enabled.
func (a *App) RegenerateMCPToken() (string, error) {
	if a.storer == nil {
		return "", fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return "", err
	}

	tok, err := generateMCPToken()
	if err != nil {
		return "", err
	}
	cfg.MCPAuthToken = tok

	if err := a.storer.SaveConfig(cfg); err != nil {
		return "", err
	}

	a.syncMCPServer(cfg)
	return tok, nil
}

func (a *App) getCharacterManager() (*characters.Manager, error) {
	a.mu.RLock()
	charm := a.charm
	a.mu.RUnlock()
	if charm != nil {
		return charm, nil
	}
	if a.storer == nil {
		return nil, fmt.Errorf("storage not initialized")
	}
	charm, err := characters.NewManager(a.storer, "")
	if err != nil {
		return nil, err
	}
	a.mu.Lock()
	a.charm = charm
	a.mu.Unlock()
	return charm, nil
}

// GetCharacters returns all discovered and scanned characters for the Character Showcase.
func (a *App) GetCharacters() ([]characters.Character, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return nil, err
	}
	return charm.List()
}

// GetCharacter returns detailed data for a single character by key or name.
func (a *App) GetCharacter(key string) (*characters.Character, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return nil, err
	}
	return charm.Get(key)
}

// GetCharacterShowcaseStatus reports Mundus Advisor readiness and portrait capture settings.
func (a *App) GetCharacterShowcaseStatus() (characters.ShowcaseStatus, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return characters.ShowcaseStatus{}, err
	}
	return charm.GetShowcaseStatus()
}

// ListCharacterScreenshots returns image files from the active ESO Screenshots directory.
func (a *App) ListCharacterScreenshots() ([]characters.ScreenshotInfo, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return nil, err
	}
	return charm.ListScreenshots()
}

// PickCharacterPortraitFile opens a native file dialog to pick a custom portrait image.
func (a *App) PickCharacterPortraitFile() (string, error) {
	if a.ctx == nil {
		return "", fmt.Errorf("window context not initialized")
	}
	return runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select Character Portrait",
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Image Files (*.png, *.jpg, *.jpeg)",
				Pattern:     "*.png;*.jpg;*.jpeg",
			},
		},
	})
}

// SetCharacterPortrait imports and stores a portrait image for the given character.
func (a *App) SetCharacterPortrait(key string, path string) (characters.PortraitRef, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return characters.PortraitRef{}, err
	}
	return charm.SetPortrait(key, path)
}

// ClearCharacterPortrait removes any custom or auto-captured portrait for the given character.
func (a *App) ClearCharacterPortrait(key string) error {
	charm, err := a.getCharacterManager()
	if err != nil {
		return err
	}
	return charm.ClearPortrait(key)
}

// SetCharacterEmblemPortrait switches the given character to the non-bust class/alliance emblem.
func (a *App) SetCharacterEmblemPortrait(key string) (characters.PortraitRef, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return characters.PortraitRef{}, err
	}
	return charm.SetEmblemPortrait(key)
}

// GetCharacterPortrait returns the stored portrait data URL for a character, if any.
func (a *App) GetCharacterPortrait(key string) (string, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return "", err
	}
	return charm.GetPortraitDataURL(key)
}

// MatchCharacterAutoCapture checks for a recent Advisor capture marker and matches it to a screenshot.
func (a *App) MatchCharacterAutoCapture() (string, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return "", err
	}
	return charm.MatchAutoCapture(time.Now().UTC())
}

// SetCharacterTags updates tags for a character and triggers
// optional scoped profile auto-switching when enabled and tag-linked.
func (a *App) SetCharacterTags(key string, tags []string) (characters.TagUpdateResult, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return characters.TagUpdateResult{}, err
	}
	return charm.SetCharacterTags(key, tags)
}

// GetCharacterAutoSwitchConfig returns the optional automatic profile switching settings.
func (a *App) GetCharacterAutoSwitchConfig() (domain.CharacterAutoSwitchConfig, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return domain.CharacterAutoSwitchConfig{}, err
	}
	return charm.GetAutoSwitchConfig()
}

// SetCharacterAutoSwitchConfig validates and persists the optional automatic profile switching settings.
func (a *App) SetCharacterAutoSwitchConfig(cfg domain.CharacterAutoSwitchConfig) (domain.CharacterAutoSwitchConfig, error) {
	charm, err := a.getCharacterManager()
	if err != nil {
		return domain.CharacterAutoSwitchConfig{}, err
	}
	return charm.SetAutoSwitchConfig(cfg)
}

func (a *App) getFeedbackClient() *feedback.Client {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.feedbackc == nil {
		a.feedbackc = feedback.NewClient()
		if a.storer != nil {
			a.feedbackc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, a.storer, privacy.ServiceFeedback))
		}
	}
	return a.feedbackc
}

// GetFeedbackDefaults returns current Mundus version, timestamps, platform info,
// feedback categories, and initial capture toggles derived from user privacy settings.
func (a *App) GetFeedbackDefaults() (feedback.DefaultsResponse, error) {
	now := time.Now()
	mode := privacy.DefaultFeedbackMetadataMode
	enabled := true
	handle := ""
	accountHandle := ""
	gitlabLinked := false
	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil {
			mode = cfg.GetFeedbackMetadataMode()
			enabled = privacy.IsEnabled(cfg, privacy.ServiceFeedback)
			handle = cfg.SocialHandle
			if privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" {
				accountHandle = cfg.AccountHandle
				if accountHandle == "" {
					accountHandle = cfg.SocialHandle
				}
				for _, p := range cfg.AccountLinkedProviders {
					if strings.EqualFold(p.Provider, "gitlab") {
						gitlabLinked = true
						break
					}
				}
			}
		}
	}
	incVer, incSys, incDiag := feedback.MetadataFlagsForMode(mode)
	hw := feedback.DetectHardwareInfo()
	return feedback.DefaultsResponse{
		AppVersion:           feedback.NormalizeVersion(a.GetVersion()),
		SubmittedAtISO:       now.UTC().Format(time.RFC3339),
		SubmittedAtLocal:     now.Format("2006-01-02 15:04:05 MST"),
		OS:                   hw.OS,
		Arch:                 hw.Arch,
		OSVersion:            hw.OSVersion,
		CPUModel:             hw.CPUModel,
		CPUCores:             hw.CPUCores,
		MemoryGB:             hw.MemoryGB,
		Categories:           feedback.Categories(),
		FeedbackEnabled:      enabled,
		FeedbackMetadataMode: mode,
		IncludeVersionInfo:   incVer,
		IncludeSystemInfo:    incSys,
		IncludeDiagnostics:   incDiag,
		ContactHandle:        handle,
		AccountHandle:        accountHandle,
		GitLabLinked:         gitlabLinked,
	}, nil
}

// PreviewFeedbackTicket builds a live Markdown ticket preview, pre-filled GitLab URL,
// and transparent CapturedFields disclosure strictly honoring the user's capture toggles.
func (a *App) PreviewFeedbackTicket(req feedback.TicketRequest) (*feedback.TicketPreview, error) {
	if req.IncludeDiagnostics && req.Diagnostics == nil {
		if addonm := a.getAddonManager(); addonm != nil {
			if bundle, err := addonm.GenerateDiagnosticsBundle(); err == nil {
				req.Diagnostics = feedback.SummarizeDiagnostics(bundle)
			}
		}
	}
	preview := feedback.BuildPreview(req, a.GetVersion(), time.Now())
	return &preview, nil
}

// SubmitFeedbackTicket validates, sanitizes per privacy preferences, and submits a feedback ticket.
// Submission date and time are always captured fresh at the moment of submission when permitted.
func (a *App) SubmitFeedbackTicket(req feedback.TicketRequest) (*feedback.SubmitResponse, error) {
	var accountToken string
	if a.storer != nil {
		cfg, err := a.storer.GetConfig()
		if err != nil {
			return nil, fmt.Errorf("failed to read configuration: %w", err)
		}
		if err := privacy.RequireEnabled(cfg, privacy.ServiceFeedback); err != nil {
			return nil, err
		}
		if privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" {
			accountToken = cfg.AccountSessionToken
		}
	}

	if req.IncludeDiagnostics && req.Diagnostics == nil {
		if addonm := a.getAddonManager(); addonm != nil {
			if bundle, err := addonm.GenerateDiagnosticsBundle(); err == nil {
				req.Diagnostics = feedback.SummarizeDiagnostics(bundle)
			}
		}
	}

	// Capture fresh submission timestamp when IncludeVersionInfo is enabled
	req.SubmittedAtISO = ""
	req.SubmittedAtLocal = ""
	feedback.SanitizeAndPopulate(&req, a.GetVersion(), time.Now())

	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	fc := a.getFeedbackClient()
	fc.SetAuthToken(accountToken)
	return fc.Submit(ctx, req)
}

// === Mundus Account Wails Methods ===

func (a *App) getAccountClient() *account.Client {
	a.mu.Lock()
	defer a.mu.Unlock()
	var token string
	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil {
			token = cfg.AccountSessionToken
		}
	}
	if a.accountc == nil {
		a.accountc = account.NewClient(token)
		a.accountc.SetOnUnauthorized(a.handleAccountSessionRevoked)
		if a.storer != nil {
			a.accountc.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, a.storer, privacy.ServiceMundusAccount))
		}
	} else {
		a.accountc.SetToken(token)
	}
	return a.accountc
}

func (a *App) getOpenURLFunc() func(string) error {
	a.mu.RLock()
	fn := a.openURLFunc
	a.mu.RUnlock()
	if fn != nil {
		return fn
	}
	return browser.OpenURL
}

func (a *App) handleAccountSessionRevoked() {
	if a.storer != nil {
		if cfg, err := a.storer.GetConfig(); err == nil {
			cfg.AccountUserID = ""
			cfg.AccountAuthUserID = ""
			cfg.AccountHandle = ""
			cfg.AccountDisplayName = ""
			cfg.AccountEmail = ""
			cfg.AccountEmailVerified = false
			cfg.AccountSessionToken = ""
			cfg.AccountLinkedProviders = nil
			_ = a.storer.SaveConfig(cfg)
		}
	}
	if a.ctx != nil {
		runtime.EventsEmit(a.ctx, "account-updated", nil)
	}
}

func (a *App) applyAccountSessionToConfig(sess *account.AccountSession, token string) {
	if a.storer == nil || sess == nil {
		return
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return
	}
	cfg.AccountUserID = sess.UserID
	cfg.AccountAuthUserID = sess.AuthUserID
	cfg.AccountHandle = sess.Handle
	cfg.AccountDisplayName = sess.DisplayName
	cfg.AccountEmail = sess.Email
	cfg.AccountEmailVerified = sess.EmailVerified
	if token != "" {
		cfg.AccountSessionToken = token
	}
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

	// Keep social metadata aligned when account owns a handle
	if sess.Handle != "" {
		cfg.SocialUserID = sess.UserID
		cfg.SocialHandle = sess.Handle
		cfg.SocialDisplayName = sess.DisplayName
		if sess.Email != "" {
			cfg.SocialEmail = sess.Email
			cfg.SocialEmailVerified = sess.EmailVerified
		}
	}
	_ = a.storer.SaveConfig(cfg)

	if privacy.IsEnabled(cfg, privacy.ServiceSocialSharing) && a.resolveSocialToken() != "" {
		a.startSocialStream(cfg)
	}
	if a.ctx != nil {
		runtime.EventsEmit(a.ctx, "account-updated", sess)
	}
}

func (a *App) requireAccountEnabled() (store.Config, error) {
	if a.storer == nil {
		return store.Config{}, fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return store.Config{}, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceMundusAccount); err != nil {
		return cfg, fmt.Errorf("mundus account is disabled in privacy settings: %w", err)
	}
	return cfg, nil
}

func (a *App) beginAccountAuthContext() (context.Context, func()) {
	baseCtx := a.ctx
	if baseCtx == nil {
		baseCtx = context.Background()
	}

	a.accountAuthMu.Lock()
	if a.accountAuthCancel != nil {
		a.accountAuthCancel()
		a.accountAuthCancel = nil
	}
	a.accountAuthSeq++
	seq := a.accountAuthSeq
	ctx, cancel := context.WithCancel(baseCtx)
	a.accountAuthCancel = cancel
	a.accountAuthMu.Unlock()

	cleanup := func() {
		cancel()
		a.accountAuthMu.Lock()
		if a.accountAuthSeq == seq {
			a.accountAuthCancel = nil
		}
		a.accountAuthMu.Unlock()
	}
	return ctx, cleanup
}

// CancelAccountAuth cancels any active browser sign-in or provider-linking flow.
func (a *App) CancelAccountAuth() {
	a.accountAuthMu.Lock()
	cancel := a.accountAuthCancel
	a.accountAuthCancel = nil
	a.accountAuthMu.Unlock()
	if cancel != nil {
		cancel()
	}
}

// StartAccountLogin opens the system browser for Google or GitLab sign-in and stores the Mundus Account session.
func (a *App) StartAccountLogin(provider string) (*account.AccountSession, error) {
	if _, err := a.requireAccountEnabled(); err != nil {
		return nil, err
	}
	ctx, cleanup := a.beginAccountAuthContext()
	defer cleanup()
	c := a.getAccountClient()
	res, err := account.LoginWithBrowser(ctx, c, provider, a.getOpenURLFunc())
	if err != nil {
		return nil, err
	}
	c.SetToken(res.Token)
	a.applyAccountSessionToConfig(&res.Account, res.Token)
	return &res.Account, nil
}

// StartProviderLink opens the browser to link an additional OAuth provider onto the active Mundus Account.
func (a *App) StartProviderLink(provider string) (*account.AccountSession, error) {
	cfg, err := a.requireAccountEnabled()
	if err != nil {
		return nil, err
	}
	if cfg.AccountSessionToken == "" {
		return nil, fmt.Errorf("sign in with a Mundus Account first")
	}
	ctx, cleanup := a.beginAccountAuthContext()
	defer cleanup()
	c := a.getAccountClient()
	res, err := account.LinkProviderWithBrowser(ctx, c, provider, a.getOpenURLFunc())
	if err != nil {
		return nil, err
	}
	a.applyAccountSessionToConfig(&res.Account, res.Token)
	return &res.Account, nil
}

// GetAccountStatus returns the current Mundus Account session (or nil if signed out).
func (a *App) GetAccountStatus() (*account.AccountSession, error) {
	cfg, err := a.requireAccountEnabled()
	if err != nil {
		return nil, err
	}
	if cfg.AccountSessionToken == "" {
		return nil, nil
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	c := a.getAccountClient()
	sess, err := c.GetSession(ctx)
	if err != nil {
		return nil, err
	}
	a.applyAccountSessionToConfig(sess, "")
	return sess, nil
}

// LinkLegacySocialHandle links the user's existing legacy social @handle token onto their Mundus Account.
func (a *App) LinkLegacySocialHandle() (*account.LinkLegacyResponse, error) {
	cfg, err := a.requireAccountEnabled()
	if err != nil {
		return nil, err
	}
	if cfg.AccountSessionToken == "" {
		return nil, fmt.Errorf("sign in with a Mundus Account first")
	}
	if cfg.SocialToken == "" {
		return nil, fmt.Errorf("no legacy social handle token found to link")
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	c := a.getAccountClient()
	res, err := c.LinkLegacyHandle(ctx, cfg.SocialToken)
	if err != nil {
		return nil, err
	}
	if sess, err := c.GetSession(ctx); err == nil {
		a.applyAccountSessionToConfig(sess, "")
	}
	return res, nil
}

// UnlinkAccountProvider unlinks a secondary OAuth provider from the signed-in Mundus Account.
func (a *App) UnlinkAccountProvider(provider string) (*account.AccountSession, error) {
	cfg, err := a.requireAccountEnabled()
	if err != nil {
		return nil, err
	}
	if cfg.AccountSessionToken == "" {
		return nil, fmt.Errorf("sign in with a Mundus Account first")
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	c := a.getAccountClient()
	if err := c.UnlinkIdentity(ctx, provider); err != nil {
		return nil, err
	}
	sess, err := c.GetSession(ctx)
	if err != nil {
		return nil, err
	}
	a.applyAccountSessionToConfig(sess, "")
	if strings.EqualFold(provider, "google") {
		if latestCfg, cfgErr := a.storer.GetConfig(); cfgErr == nil {
			if latestCfg.CloudProvider == "gdrive" && latestCfg.GDriveToken == "" {
				latestCfg.CloudProvider = "local"
				_ = a.storer.SaveConfig(latestCfg)
			}
		}
	}
	if strings.EqualFold(provider, "microsoft") {
		if latestCfg, cfgErr := a.storer.GetConfig(); cfgErr == nil {
			if latestCfg.CloudProvider == "onedrive" && latestCfg.OneDriveToken == "" {
				latestCfg.CloudProvider = "local"
				_ = a.storer.SaveConfig(latestCfg)
			}
		}
	}
	return sess, nil
}

// SignOutAccount revokes the Mundus Account session and clears local account credentials.
func (a *App) SignOutAccount() error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	if cfg.AccountSessionToken != "" && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) {
		ctx := a.ctx
		if ctx == nil {
			ctx = context.Background()
		}
		_ = a.getAccountClient().SignOut(ctx)
	}
	a.handleAccountSessionRevoked()
	return nil
}

// SaveRecoveryKeyToFile opens a native save dialog and writes the Portable Recovery Key to a 0600 text file.
func (a *App) SaveRecoveryKeyToFile(recoveryKey string, handle string) (string, error) {
	trimmedKey := strings.TrimSpace(recoveryKey)
	if trimmedKey == "" {
		return "", fmt.Errorf("recovery key cannot be empty")
	}
	if a.ctx == nil {
		return "", fmt.Errorf("window context not initialized")
	}

	safeHandle := strings.Trim(regexp.MustCompile(`[^a-zA-Z0-9_-]+`).ReplaceAllString(strings.TrimPrefix(strings.TrimSpace(handle), "@"), ""), "-_")
	defaultName := "mundus-recovery-key.txt"
	if safeHandle != "" {
		defaultName = fmt.Sprintf("mundus-recovery-key-%s.txt", safeHandle)
	}

	savePath, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		Title:           "Save Mundus Recovery Key",
		DefaultFilename: defaultName,
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Text Files (*.txt)",
				Pattern:     "*.txt",
			},
		},
	})
	if err != nil {
		return "", fmt.Errorf("failed to open save dialog: %w", err)
	}
	if savePath == "" {
		return "", nil
	}

	var b strings.Builder
	b.WriteString("Mundus Portable Recovery Key\n")
	b.WriteString("Keep this file private and store it in a password manager or safe backup location.\n")
	if safeHandle != "" {
		b.WriteString(fmt.Sprintf("Handle: @%s\n", safeHandle))
	}
	b.WriteString("\n")
	b.WriteString(trimmedKey)
	b.WriteString("\n")

	if err := os.WriteFile(savePath, []byte(b.String()), 0600); err != nil {
		return "", fmt.Errorf("failed to write recovery key file: %w", err)
	}
	return savePath, nil
}

// GetAccountPreferences fetches the user's cloud-synced preferences (timezone & clock format).
func (a *App) GetAccountPreferences() (*account.AccountPreferences, error) {
	cfg, err := a.requireAccountEnabled()
	if err != nil {
		return nil, err
	}
	if cfg.AccountSessionToken == "" {
		return nil, fmt.Errorf("sign in with a Mundus Account first")
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return a.getAccountClient().GetPreferences(ctx)
}

// UpdateAccountPreferences updates the user's cloud-synced timezone and clock format preferences.
func (a *App) UpdateAccountPreferences(timezone string, timeFormat string) (*account.AccountPreferences, error) {
	cfg, err := a.requireAccountEnabled()
	if err != nil {
		return nil, err
	}
	if cfg.AccountSessionToken == "" {
		return nil, fmt.Errorf("sign in with a Mundus Account first")
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	patch := account.AccountPreferencesPatch{
		Timezone:   strings.TrimSpace(timezone),
		TimeFormat: strings.TrimSpace(timeFormat),
		Preferences: &account.AccountPreferencesMap{
			Vendors: &account.VendorsPreferences{
				Timezone:   strings.TrimSpace(timezone),
				TimeFormat: strings.TrimSpace(timeFormat),
			},
		},
	}
	return a.getAccountClient().UpdatePreferences(ctx, patch)
}
