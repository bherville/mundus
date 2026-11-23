package backup

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/pkg/browser"
	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
	"golang.org/x/oauth2/microsoft"
	"google.golang.org/api/drive/v3"
)

// Build-time injectable OAuth client credentials (-ldflags).
// WARNING: Never commit real client secrets to a public repository.
var (
	gdriveClientID     = "YOUR_CLIENT_ID_HERE"
	gdriveClientSecret = "YOUR_CLIENT_SECRET_HERE"
	onedriveClientID   = "YOUR_ONEDRIVE_CLIENT_ID_HERE"
	dropboxClientID    = "YOUR_DROPBOX_CLIENT_ID_HERE"
)

var dropboxEndpoint = oauth2.Endpoint{
	AuthURL:  "https://www.dropbox.com/oauth2/authorize",
	TokenURL: "https://api.dropboxapi.com/oauth2/token",
}

type storerPrivacyChecker struct {
	storer store.LocalStorer
}

func (p storerPrivacyChecker) IsServiceEnabled(id privacy.ServiceID) bool {
	if p.storer == nil {
		return false
	}
	cfg, err := p.storer.GetConfig()
	if err != nil {
		return false
	}
	return privacy.IsEnabled(cfg, id)
}

func newGuardedCloudHTTPClient(ctx context.Context, storer store.LocalStorer) *http.Client {
	baseTransport := http.DefaultTransport
	if ctx != nil {
		if existingCli, ok := ctx.Value(oauth2.HTTPClient).(*http.Client); ok && existingCli != nil && existingCli.Transport != nil {
			baseTransport = existingCli.Transport
		}
	}
	return &http.Client{
		Transport: privacy.NewGuardedTransport(baseTransport, storerPrivacyChecker{storer: storer}, privacy.ServiceCloudBackups),
	}
}

func resolveOAuthClientID(override, envKey, buildDefault string) string {
	if trimmed := strings.TrimSpace(override); trimmed != "" {
		return trimmed
	}
	if envVal := strings.TrimSpace(os.Getenv(envKey)); envVal != "" {
		return envVal
	}
	return buildDefault
}

func isPlaceholderClientID(clientID string) bool {
	return clientID == "" || strings.HasPrefix(clientID, "YOUR_")
}

func runLoopbackPKCEOAuthFlow(
	ctx context.Context,
	storer store.LocalStorer,
	conf *oauth2.Config,
	providerLabel string,
	openURL func(string) error,
	extraAuthOpts ...oauth2.AuthCodeOption,
) (*oauth2.Token, error) {
	if storer == nil {
		return nil, fmt.Errorf("store is not initialized")
	}
	cfg, err := storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}
	if openURL == nil {
		openURL = browser.OpenURL
	}

	guardedCtx := context.WithValue(ctx, oauth2.HTTPClient, newGuardedCloudHTTPClient(ctx, storer))

	stateBytes := make([]byte, 32)
	if _, err := rand.Read(stateBytes); err != nil {
		return nil, fmt.Errorf("failed to generate OAuth state: %w", err)
	}
	expectedState := hex.EncodeToString(stateBytes)

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, fmt.Errorf("failed to start local listener: %w", err)
	}
	defer listener.Close()

	port := listener.Addr().(*net.TCPAddr).Port
	localConf := *conf
	localConf.RedirectURL = fmt.Sprintf("http://127.0.0.1:%d/oauth/callback", port)

	verifier := oauth2.GenerateVerifier()
	authOpts := append([]oauth2.AuthCodeOption{oauth2.S256ChallengeOption(verifier)}, extraAuthOpts...)
	authURL := localConf.AuthCodeURL(expectedState, authOpts...)

	codeChan := make(chan string, 1)
	errChan := make(chan error, 1)

	mux := http.NewServeMux()
	mux.HandleFunc("/oauth/callback", func(w http.ResponseWriter, r *http.Request) {
		query := r.URL.Query()
		if query.Get("state") != expectedState {
			http.Error(w, "Invalid OAuth state parameter", http.StatusBadRequest)
			select {
			case errChan <- fmt.Errorf("oauth state mismatch"):
			default:
			}
			return
		}
		code := query.Get("code")
		if code == "" {
			errStr := query.Get("error")
			errDesc := query.Get("error_description")
			if errDesc != "" {
				errStr = errStr + ": " + errDesc
			}
			fmt.Fprintf(w, "Authentication failed: %s", errStr)
			select {
			case errChan <- fmt.Errorf("oauth error: %s", errStr):
			default:
			}
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = fmt.Fprint(w, "<html><body style=\"font-family:sans-serif;background:#0f1117;color:#f3f4f6;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;\"><div style=\"text-align:center\"><h2>Authentication Successful</h2><p>You can close this window and return to Mundus.</p></div></body></html>")
		select {
		case codeChan <- code:
		default:
		}
	})

	server := &http.Server{Handler: mux}
	go func() {
		if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
			select {
			case errChan <- err:
			default:
			}
		}
	}()
	defer server.Close()

	if err := openURL(authURL); err != nil {
		return nil, fmt.Errorf("failed to open browser for authentication: %w", err)
	}

	timer := time.NewTimer(3 * time.Minute)
	defer timer.Stop()

	var code string
	select {
	case code = <-codeChan:
		_ = server.Close()
	case err := <-errChan:
		_ = server.Close()
		return nil, err
	case <-ctx.Done():
		_ = server.Close()
		return nil, ctx.Err()
	case <-timer.C:
		_ = server.Close()
		return nil, fmt.Errorf("%s authentication timed out after 3 minutes", providerLabel)
	}

	token, err := localConf.Exchange(guardedCtx, code, oauth2.VerifierOption(verifier))
	if err != nil {
		return nil, fmt.Errorf("failed to exchange token: %w", err)
	}
	return token, nil
}

func saveDestinationOAuthToken(storer store.LocalStorer, destID, provider string, token *oauth2.Token) error {
	if storer == nil || token == nil {
		return nil
	}
	tokenBytes, err := json.Marshal(token)
	if err != nil {
		return fmt.Errorf("failed to serialize token: %w", err)
	}
	tokenJSON := string(tokenBytes)

	cfg, err := storer.GetConfig()
	if err != nil {
		return err
	}

	if destID != "" {
		for i := range cfg.CloudDestinations {
			if cfg.CloudDestinations[i].ID == destID {
				cfg.CloudDestinations[i].OAuthToken = tokenJSON
				break
			}
		}
	}

	if destID == "" || destID == store.LegacyDestinationID(provider) {
		switch provider {
		case "gdrive":
			cfg.GDriveToken = tokenJSON
		case "onedrive":
			cfg.OneDriveToken = tokenJSON
		case "dropbox":
			cfg.DropboxToken = tokenJSON
		}
	}

	return storer.SaveConfig(cfg)
}

type persistingTokenSource struct {
	mu       sync.Mutex
	base     oauth2.TokenSource
	storer   store.LocalStorer
	destID   string
	provider string
	lastAcc  string
	lastRef  string
}

func (p *persistingTokenSource) Token() (*oauth2.Token, error) {
	tok, err := p.base.Token()
	if err != nil || tok == nil {
		return tok, err
	}
	p.mu.Lock()
	changed := tok.AccessToken != p.lastAcc || (tok.RefreshToken != "" && tok.RefreshToken != p.lastRef)
	if changed {
		p.lastAcc = tok.AccessToken
		if tok.RefreshToken != "" {
			p.lastRef = tok.RefreshToken
		}
	}
	p.mu.Unlock()

	if changed && p.storer != nil {
		_ = saveDestinationOAuthToken(p.storer, p.destID, p.provider, tok)
	}
	return tok, nil
}

// AuthenticateGDrive starts a local web server, opens the browser to authenticate with Google,
// catches the callback, and saves the resulting token to the config.
func AuthenticateGDrive(storer store.LocalStorer) error {
	return AuthenticateGDriveDestination(storer, "")
}

// AuthenticateGDriveDestination authenticates a Google Drive destination via standalone OAuth2 PKCE.
func AuthenticateGDriveDestination(storer store.LocalStorer, destID string) error {
	conf := &oauth2.Config{
		ClientID:     gdriveClientID,
		ClientSecret: gdriveClientSecret,
		Scopes:       []string{drive.DriveFileScope},
		Endpoint:     google.Endpoint,
	}
	token, err := runLoopbackPKCEOAuthFlow(context.Background(), storer, conf, "google drive", nil, oauth2.AccessTypeOffline)
	if err != nil {
		return err
	}
	return saveDestinationOAuthToken(storer, destID, "gdrive", token)
}

// AuthenticateOneDriveDestination authenticates a Microsoft OneDrive destination via standalone OAuth2 PKCE.
func AuthenticateOneDriveDestination(storer store.LocalStorer, destID, customClientID string) error {
	clientID := resolveOAuthClientID(customClientID, "MUNDUS_ONEDRIVE_CLIENT_ID", onedriveClientID)
	if isPlaceholderClientID(clientID) {
		return fmt.Errorf("OneDrive standalone OAuth client ID is not configured; sign in with Microsoft via Mundus Account or configure a custom Client ID")
	}
	conf := &oauth2.Config{
		ClientID: clientID,
		Scopes:   []string{"offline_access", "User.Read", "Files.ReadWrite"},
		Endpoint: microsoft.AzureADEndpoint("common"),
	}
	token, err := runLoopbackPKCEOAuthFlow(context.Background(), storer, conf, "microsoft onedrive", nil, oauth2.AccessTypeOffline)
	if err != nil {
		return err
	}
	return saveDestinationOAuthToken(storer, destID, "onedrive", token)
}

// AuthenticateDropboxDestination authenticates a Dropbox destination via standalone OAuth2 PKCE.
func AuthenticateDropboxDestination(storer store.LocalStorer, destID, customClientID string) error {
	clientID := resolveOAuthClientID(customClientID, "MUNDUS_DROPBOX_CLIENT_ID", dropboxClientID)
	if isPlaceholderClientID(clientID) {
		return fmt.Errorf("Dropbox App Key (Client ID) is not configured; enter your Dropbox App Key in the destination settings")
	}
	conf := &oauth2.Config{
		ClientID: clientID,
		Scopes:   []string{"files.content.write", "files.content.read", "files.metadata.read"},
		Endpoint: dropboxEndpoint,
	}
	token, err := runLoopbackPKCEOAuthFlow(
		context.Background(),
		storer,
		conf,
		"dropbox",
		nil,
		oauth2.SetAuthURLParam("token_access_type", "offline"),
	)
	if err != nil {
		return err
	}
	return saveDestinationOAuthToken(storer, destID, "dropbox", token)
}

// DisconnectGDrive clears the legacy local Google Drive token and resets cloud_provider if unlinked.
func DisconnectGDrive(storer store.LocalStorer) error {
	cfg, err := storer.GetConfig()
	if err != nil {
		return err
	}
	cfg.GDriveToken = ""
	for i := range cfg.CloudDestinations {
		if cfg.CloudDestinations[i].Provider == "gdrive" {
			cfg.CloudDestinations[i].OAuthToken = ""
		}
	}
	if cfg.CloudProvider == "gdrive" && !hasLinkedProvider(cfg, "google") {
		cfg.CloudProvider = "local"
	}
	return storer.SaveConfig(cfg)
}

// DisconnectCloudDestination clears OAuth credentials for a specific cloud destination ID.
func DisconnectCloudDestination(storer store.LocalStorer, destID string) error {
	cfg, err := storer.GetConfig()
	if err != nil {
		return err
	}
	if len(cfg.CloudDestinations) == 0 {
		cfg.CloudDestinations = cfg.EffectiveCloudDestinations()
	}
	for i := range cfg.CloudDestinations {
		if cfg.CloudDestinations[i].ID == destID {
			cfg.CloudDestinations[i].OAuthToken = ""
			cfg.CloudDestinations[i].UseAccount = false
			switch cfg.CloudDestinations[i].Provider {
			case "gdrive":
				if destID == store.LegacyDestinationID("gdrive") {
					cfg.GDriveToken = ""
				}
			case "onedrive":
				if destID == store.LegacyDestinationID("onedrive") {
					cfg.OneDriveToken = ""
				}
			case "dropbox":
				if destID == store.LegacyDestinationID("dropbox") {
					cfg.DropboxToken = ""
				}
			}
			return storer.SaveConfig(cfg)
		}
	}

	switch destID {
	case "", store.LegacyDestinationID("gdrive"):
		return DisconnectGDrive(storer)
	case store.LegacyDestinationID("onedrive"):
		cfg.OneDriveToken = ""
		return storer.SaveConfig(cfg)
	case store.LegacyDestinationID("dropbox"):
		cfg.DropboxToken = ""
		return storer.SaveConfig(cfg)
	}
	return nil
}

type accountDriveTokenSource struct {
	ctx    context.Context
	client *account.Client
}

func (s *accountDriveTokenSource) Token() (*oauth2.Token, error) {
	if s.client == nil {
		return nil, fmt.Errorf("mundus account client is not available")
	}
	res, err := s.client.GetGoogleDriveToken(s.ctx)
	if err != nil {
		return nil, err
	}
	if !res.HasDriveScope {
		return nil, fmt.Errorf("linked google account does not have google drive permission; please re-link Google in Settings -> Account")
	}
	ttl := res.ExpiresIn
	if ttl <= 0 {
		ttl = 3600
	}
	tokenType := res.TokenType
	if tokenType == "" {
		tokenType = "Bearer"
	}
	return &oauth2.Token{
		AccessToken: res.AccessToken,
		TokenType:   tokenType,
		Expiry:      time.Now().Add(time.Duration(ttl) * time.Second),
	}, nil
}

type accountOneDriveTokenSource struct {
	ctx    context.Context
	client *account.Client
}

func (s *accountOneDriveTokenSource) Token() (*oauth2.Token, error) {
	if s.client == nil {
		return nil, fmt.Errorf("mundus account client is not available")
	}
	res, err := s.client.GetOneDriveToken(s.ctx)
	if err != nil {
		return nil, err
	}
	if !res.HasOneDriveScope {
		return nil, fmt.Errorf("linked microsoft account does not have OneDrive permission; please re-link Microsoft in Settings -> Account")
	}
	ttl := res.ExpiresIn
	if ttl <= 0 {
		ttl = 3600
	}
	tokenType := res.TokenType
	if tokenType == "" {
		tokenType = "Bearer"
	}
	return &oauth2.Token{
		AccessToken: res.AccessToken,
		TokenType:   tokenType,
		Expiry:      time.Now().Add(time.Duration(ttl) * time.Second),
	}, nil
}

func hasLinkedProvider(cfg store.Config, provider string) bool {
	for _, p := range cfg.AccountLinkedProviders {
		if strings.EqualFold(p.Provider, provider) {
			return true
		}
	}
	return false
}

func resolveAccountClient(cfg store.Config, storer store.LocalStorer, accClient *account.Client) *account.Client {
	client := accClient
	if client == nil {
		client = account.NewClient(cfg.AccountSessionToken)
		client.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, storerPrivacyChecker{storer: storer}, privacy.ServiceMundusAccount))
	} else if client.GetToken() == "" {
		client.SetToken(cfg.AccountSessionToken)
	}
	return client
}

// GetGDriveClient returns an authenticated *http.Client for Google Drive.
func GetGDriveClient(ctx context.Context, storer store.LocalStorer) (*http.Client, error) {
	return GetGDriveClientWithAccount(ctx, storer, nil)
}

// GetGDriveClientWithAccount returns an authenticated *http.Client for Google Drive,
// preferring the linked Mundus Account Google token when available and falling back to legacy cfg.GDriveToken.
func GetGDriveClientWithAccount(ctx context.Context, storer store.LocalStorer, accClient *account.Client) (*http.Client, error) {
	return GetGDriveClientForDestination(ctx, storer, accClient, store.CloudDestination{
		ID:         store.LegacyDestinationID("gdrive"),
		Provider:   "gdrive",
		UseAccount: true,
	})
}

// GetGDriveClientForDestination returns an authenticated *http.Client for a Google Drive destination.
func GetGDriveClientForDestination(ctx context.Context, storer store.LocalStorer, accClient *account.Client, dest store.CloudDestination) (*http.Client, error) {
	cfg, err := storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}

	guardedCtx := context.WithValue(ctx, oauth2.HTTPClient, newGuardedCloudHTTPClient(ctx, storer))

	useAccount := dest.UseAccount
	if useAccount && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" && hasLinkedProvider(cfg, "google") {
		client := resolveAccountClient(cfg, storer, accClient)
		ts := oauth2.ReuseTokenSource(nil, &accountDriveTokenSource{
			ctx:    guardedCtx,
			client: client,
		})
		tok, err := ts.Token()
		if err != nil {
			return nil, fmt.Errorf("failed to obtain google drive access from mundus account: %w", err)
		}
		return oauth2.NewClient(guardedCtx, oauth2.ReuseTokenSource(tok, ts)), nil
	}

	rawToken := dest.OAuthToken
	if rawToken == "" {
		rawToken = cfg.GDriveToken
	}
	if rawToken == "" {
		if privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" {
			return nil, fmt.Errorf("google drive requires linking your Google account in Settings -> Account & Sync")
		}
		return nil, fmt.Errorf("google drive is not authenticated")
	}

	var token oauth2.Token
	if err := json.Unmarshal([]byte(rawToken), &token); err != nil {
		return nil, fmt.Errorf("invalid token in config: %w", err)
	}

	conf := &oauth2.Config{
		ClientID:     gdriveClientID,
		ClientSecret: gdriveClientSecret,
		Endpoint:     google.Endpoint,
	}

	ts := &persistingTokenSource{
		base:     conf.TokenSource(guardedCtx, &token),
		storer:   storer,
		destID:   dest.ID,
		provider: "gdrive",
		lastAcc:  token.AccessToken,
		lastRef:  token.RefreshToken,
	}
	return oauth2.NewClient(guardedCtx, oauth2.ReuseTokenSource(&token, ts)), nil
}

// GetOneDriveClientWithAccount returns an authenticated *http.Client for Microsoft OneDrive.
func GetOneDriveClientWithAccount(ctx context.Context, storer store.LocalStorer, accClient *account.Client) (*http.Client, error) {
	return GetOneDriveClientForDestination(ctx, storer, accClient, store.CloudDestination{
		ID:         store.LegacyDestinationID("onedrive"),
		Provider:   "onedrive",
		UseAccount: true,
	})
}

// GetOneDriveClientForDestination returns an authenticated *http.Client for a Microsoft OneDrive destination.
func GetOneDriveClientForDestination(ctx context.Context, storer store.LocalStorer, accClient *account.Client, dest store.CloudDestination) (*http.Client, error) {
	cfg, err := storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}

	guardedCtx := context.WithValue(ctx, oauth2.HTTPClient, newGuardedCloudHTTPClient(ctx, storer))

	useAccount := dest.UseAccount
	if useAccount && privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" && hasLinkedProvider(cfg, "microsoft") {
		client := resolveAccountClient(cfg, storer, accClient)
		ts := oauth2.ReuseTokenSource(nil, &accountOneDriveTokenSource{
			ctx:    guardedCtx,
			client: client,
		})
		tok, err := ts.Token()
		if err != nil {
			return nil, fmt.Errorf("failed to obtain OneDrive access from mundus account: %w", err)
		}
		return oauth2.NewClient(guardedCtx, oauth2.ReuseTokenSource(tok, ts)), nil
	}

	rawToken := dest.OAuthToken
	if rawToken == "" {
		rawToken = cfg.OneDriveToken
	}
	if rawToken == "" {
		if privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" {
			return nil, fmt.Errorf("OneDrive requires linking your Microsoft account in Settings -> Account & Sync (or authenticating standalone)")
		}
		return nil, fmt.Errorf("OneDrive is not authenticated")
	}

	var token oauth2.Token
	if err := json.Unmarshal([]byte(rawToken), &token); err != nil {
		return nil, fmt.Errorf("invalid OneDrive token in config: %w", err)
	}

	conf := &oauth2.Config{
		ClientID: resolveOAuthClientID(dest.ClientID, "MUNDUS_ONEDRIVE_CLIENT_ID", onedriveClientID),
		Endpoint: microsoft.AzureADEndpoint("common"),
	}
	ts := &persistingTokenSource{
		base:     conf.TokenSource(guardedCtx, &token),
		storer:   storer,
		destID:   dest.ID,
		provider: "onedrive",
		lastAcc:  token.AccessToken,
		lastRef:  token.RefreshToken,
	}
	return oauth2.NewClient(guardedCtx, oauth2.ReuseTokenSource(&token, ts)), nil
}

// GetDropboxClient returns an authenticated *http.Client for Dropbox.
func GetDropboxClient(ctx context.Context, storer store.LocalStorer) (*http.Client, error) {
	return GetDropboxClientForDestination(ctx, storer, store.CloudDestination{
		ID:       store.LegacyDestinationID("dropbox"),
		Provider: "dropbox",
	})
}

// GetDropboxClientForDestination returns an authenticated *http.Client for a Dropbox destination.
func GetDropboxClientForDestination(ctx context.Context, storer store.LocalStorer, dest store.CloudDestination) (*http.Client, error) {
	cfg, err := storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if err := privacy.RequireEnabled(cfg, privacy.ServiceCloudBackups); err != nil {
		return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
	}

	rawToken := dest.OAuthToken
	if rawToken == "" {
		rawToken = cfg.DropboxToken
	}
	if rawToken == "" {
		return nil, fmt.Errorf("Dropbox is not authenticated")
	}

	var token oauth2.Token
	if err := json.Unmarshal([]byte(rawToken), &token); err != nil {
		return nil, fmt.Errorf("invalid Dropbox token in config: %w", err)
	}

	guardedCtx := context.WithValue(ctx, oauth2.HTTPClient, newGuardedCloudHTTPClient(ctx, storer))
	conf := &oauth2.Config{
		ClientID: resolveOAuthClientID(dest.ClientID, "MUNDUS_DROPBOX_CLIENT_ID", dropboxClientID),
		Endpoint: dropboxEndpoint,
	}
	ts := &persistingTokenSource{
		base:     conf.TokenSource(guardedCtx, &token),
		storer:   storer,
		destID:   dest.ID,
		provider: "dropbox",
		lastAcc:  token.AccessToken,
		lastRef:  token.RefreshToken,
	}
	return oauth2.NewClient(guardedCtx, oauth2.ReuseTokenSource(&token, ts)), nil
}
