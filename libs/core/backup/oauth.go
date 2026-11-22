package backup

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"strings"
	"time"

	"github.com/pkg/browser"
	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
	"google.golang.org/api/drive/v3"
)

// We use placeholder credentials here. In a production app, you would inject
// these during build time using ldflags, or prompt the user.
// WARNING: Do not commit these real keys to a public repository!
var (
	gdriveClientID     = "YOUR_CLIENT_ID_HERE"
	gdriveClientSecret = "YOUR_CLIENT_SECRET_HERE"
)

// AuthenticateGDrive starts a local web server, opens the browser to authenticate with Google,
// catches the callback, and saves the resulting token to the config.
func AuthenticateGDrive(storer store.LocalStorer) error {
	ctx := context.Background()

	// Spin up a listener on a random port or a fixed port (e.g., 8080 is often used for local callbacks)
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return fmt.Errorf("failed to start local listener: %w", err)
	}
	defer listener.Close()

	port := listener.Addr().(*net.TCPAddr).Port
	redirectURL := fmt.Sprintf("http://127.0.0.1:%d/oauth/callback", port)

	conf := &oauth2.Config{
		ClientID:     gdriveClientID,
		ClientSecret: gdriveClientSecret,
		Scopes:       []string{drive.DriveFileScope},
		Endpoint:     google.Endpoint,
		RedirectURL:  redirectURL,
	}

	authURL := conf.AuthCodeURL("state-token", oauth2.AccessTypeOffline)

	// Open the browser
	if err := browser.OpenURL(authURL); err != nil {
		return fmt.Errorf("failed to open browser for authentication: %w", err)
	}

	codeChan := make(chan string)
	errChan := make(chan error)

	mux := http.NewServeMux()
	mux.HandleFunc("/oauth/callback", func(w http.ResponseWriter, r *http.Request) {
		query := r.URL.Query()
		code := query.Get("code")
		if code == "" {
			errStr := query.Get("error")
			fmt.Fprintf(w, "Authentication failed: %s", errStr)
			errChan <- fmt.Errorf("oauth error: %s", errStr)
			return
		}
		fmt.Fprintf(w, "Authentication successful! You can close this window and return to Mundus.")
		codeChan <- code
	})

	server := &http.Server{Handler: mux}
	go func() {
		if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
			errChan <- err
		}
	}()

	var code string
	select {
	case code = <-codeChan:
		server.Close()
	case err := <-errChan:
		server.Close()
		return err
	}

	token, err := conf.Exchange(ctx, code)
	if err != nil {
		return fmt.Errorf("failed to exchange token: %w", err)
	}

	tokenBytes, err := json.Marshal(token)
	if err != nil {
		return fmt.Errorf("failed to serialize token: %w", err)
	}

	// Save token to config
	cfg, err := storer.GetConfig()
	if err != nil {
		return err
	}
	cfg.GDriveToken = string(tokenBytes)
	return storer.SaveConfig(cfg)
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

func hasLinkedGoogleProvider(cfg store.Config) bool {
	for _, p := range cfg.AccountLinkedProviders {
		if strings.EqualFold(p.Provider, "google") {
			return true
		}
	}
	return false
}

// GetGDriveClient returns an authenticated *http.Client for Google Drive.
func GetGDriveClient(ctx context.Context, storer store.LocalStorer) (*http.Client, error) {
	return GetGDriveClientWithAccount(ctx, storer, nil)
}

// GetGDriveClientWithAccount returns an authenticated *http.Client for Google Drive,
// preferring the linked Mundus Account Google token when available and falling back to legacy cfg.GDriveToken.
func GetGDriveClientWithAccount(ctx context.Context, storer store.LocalStorer, accClient *account.Client) (*http.Client, error) {
	cfg, err := storer.GetConfig()
	if err != nil {
		return nil, err
	}

	if privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" && hasLinkedGoogleProvider(cfg) {
		client := accClient
		if client == nil {
			client = account.NewClient(cfg.AccountSessionToken)
			client.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, storer, privacy.ServiceMundusAccount))
		} else if client.GetToken() == "" {
			client.SetToken(cfg.AccountSessionToken)
		}
		ts := oauth2.ReuseTokenSource(nil, &accountDriveTokenSource{
			ctx:    ctx,
			client: client,
		})
		// Eagerly fetch initial token so authorization errors surface immediately on storage creation.
		tok, err := ts.Token()
		if err != nil {
			return nil, fmt.Errorf("failed to obtain google drive access from mundus account: %w", err)
		}
		return oauth2.NewClient(ctx, oauth2.ReuseTokenSource(tok, ts)), nil
	}

	if cfg.GDriveToken == "" {
		if privacy.IsEnabled(cfg, privacy.ServiceMundusAccount) && cfg.AccountSessionToken != "" {
			return nil, fmt.Errorf("google drive requires linking your Google account in Settings -> Account")
		}
		return nil, fmt.Errorf("google drive is not authenticated")
	}

	var token oauth2.Token
	if err := json.Unmarshal([]byte(cfg.GDriveToken), &token); err != nil {
		return nil, fmt.Errorf("invalid token in config: %w", err)
	}

	conf := &oauth2.Config{
		ClientID:     gdriveClientID,
		ClientSecret: gdriveClientSecret,
		Endpoint:     google.Endpoint,
	}

	// oauth2.Config.Client automatically refreshes tokens if necessary
	client := conf.Client(ctx, &token)
	return client, nil
}
