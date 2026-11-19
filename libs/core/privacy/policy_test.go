package privacy_test

import (
	"errors"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/privacy"
)

type dummyChecker struct {
	enabled map[privacy.ServiceID]bool
}

func (d *dummyChecker) IsServiceEnabled(id privacy.ServiceID) bool {
	return d.enabled[id]
}

type testConfig struct {
	ShareShortenerEnabled bool
	AutoCheckUpdates      bool
	AutoCheckAddonUpdates bool
	LoadRemoteMedia       bool
	SocialEnabled         bool
}

func TestRegistry_AllServicesAndDefaults(t *testing.T) {
	services := privacy.AllServices()
	if len(services) != 7 {
		t.Fatalf("expected 7 registered services, got %d", len(services))
	}

	for _, s := range services {
		if !s.DefaultBool {
			t.Errorf("expected default true for service %s", s.ID)
		}
		if s.ConfigKey == "" {
			t.Errorf("expected non-empty config key for %s", s.ID)
		}
		if len(s.Endpoints) == 0 {
			t.Errorf("expected endpoints registered for %s", s.ID)
		}
	}

	v := viper.New()
	privacy.ApplyDefaults(v)

	if !v.GetBool("share_shortener_enabled") {
		t.Errorf("expected share_shortener_enabled true in viper defaults")
	}
	if v.GetString("social_privacy_mode") != "public" {
		t.Errorf("expected social_privacy_mode public, got %s", v.GetString("social_privacy_mode"))
	}
	if v.GetString("social_discoverability") != "public" {
		t.Errorf("expected social_discoverability public, got %s", v.GetString("social_discoverability"))
	}
	if v.GetString("social_sharing_privacy") != "public" {
		t.Errorf("expected social_sharing_privacy public, got %s", v.GetString("social_sharing_privacy"))
	}
	if v.GetString("feedback_metadata_mode") != "standard" {
		t.Errorf("expected feedback_metadata_mode standard, got %s", v.GetString("feedback_metadata_mode"))
	}

	// Verify legacy baseline map and unacknowledged detection
	baseline := privacy.LegacyBaselineMap()
	if len(baseline) != 4 {
		t.Fatalf("expected 4 legacy baseline services, got %d", len(baseline))
	}
	if !baseline[string(privacy.ServiceShareShortener)] || !baseline[string(privacy.ServiceAppUpdates)] ||
		!baseline[string(privacy.ServiceAddonUpdates)] || !baseline[string(privacy.ServiceRemoteMedia)] {
		t.Errorf("expected legacy baseline to contain shortener, updates, and remote media")
	}
	if baseline[string(privacy.ServiceSocialSharing)] {
		t.Errorf("social_sharing should NOT be in legacy baseline")
	}
	if baseline[string(privacy.ServiceWeeklyVendors)] {
		t.Errorf("weekly_vendors should NOT be in legacy baseline")
	}
	if baseline[string(privacy.ServiceFeedback)] {
		t.Errorf("feedback should NOT be in legacy baseline")
	}

	unack := privacy.UnacknowledgedServices(baseline)
	if len(unack) != 3 {
		t.Errorf("expected 3 unacknowledged with baseline map (social_sharing, weekly_vendors, feedback), got %d: %+v", len(unack), unack)
	}

	allAck := privacy.AllAcknowledgedMap()
	if len(allAck) != 7 {
		t.Errorf("expected 7 acknowledged in AllAcknowledgedMap, got %d", len(allAck))
	}
	if len(privacy.UnacknowledgedServices(allAck)) != 0 {
		t.Errorf("expected 0 unacknowledged when all are acknowledged")
	}
}

func TestPolicy_IsEnabledAndRequireEnabled(t *testing.T) {
	// 1. Struct test
	cfg := testConfig{
		ShareShortenerEnabled: true,
		SocialEnabled:         false,
	}

	if !privacy.IsEnabled(cfg, privacy.ServiceShareShortener) {
		t.Errorf("expected ServiceShareShortener to be enabled")
	}
	if privacy.IsEnabled(cfg, privacy.ServiceSocialSharing) {
		t.Errorf("expected ServiceSocialSharing to be disabled")
	}

	if err := privacy.RequireEnabled(cfg, privacy.ServiceShareShortener); err != nil {
		t.Errorf("expected RequireEnabled to succeed, got %v", err)
	}

	err := privacy.RequireEnabled(cfg, privacy.ServiceSocialSharing)
	if err == nil || !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Errorf("expected ErrServiceOptedOut, got %v", err)
	}

	// 2. Checker interface test
	checker := &dummyChecker{
		enabled: map[privacy.ServiceID]bool{
			privacy.ServiceRemoteMedia: false,
		},
	}
	if privacy.IsEnabled(checker, privacy.ServiceRemoteMedia) {
		t.Errorf("expected ServiceRemoteMedia to be disabled via checker")
	}
}

func TestPolicy_GuardedTransport(t *testing.T) {
	serverHit := false
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		serverHit = true
		w.WriteHeader(http.StatusOK)
	}))
	defer ts.Close()

	checker := &dummyChecker{
		enabled: map[privacy.ServiceID]bool{
			privacy.ServiceSocialSharing: false,
		},
	}

	client := &http.Client{
		Transport: privacy.NewGuardedTransport(http.DefaultTransport, checker, privacy.ServiceSocialSharing),
	}

	// 1. Call while disabled -> blocked before egress
	_, err := client.Get(ts.URL)
	if err == nil {
		t.Fatal("expected request to fail due to opt-out")
	}
	if !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut, got %v", err)
	}
	if serverHit {
		t.Fatal("expected server not to be reached when transport is guarded and service disabled")
	}

	// 2. Enable service -> succeeds
	checker.enabled[privacy.ServiceSocialSharing] = true
	resp, err := client.Get(ts.URL)
	if err != nil {
		t.Fatalf("unexpected error when service is enabled: %v", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d", resp.StatusCode)
	}
	if !serverHit {
		t.Fatal("expected server to be reached when service enabled")
	}
}

// TestRegistry_FrontendParity enforces that every privacy service registered in the Go backend
// also has a corresponding entry in the desktop frontend privacy registry (which drives the
// Settings -> Privacy opt-out toggles, Onboarding Wizard, and PrivacyFeatureModal).
func TestRegistry_FrontendParity(t *testing.T) {
	frontendRegistryPath := filepath.Join("..", "..", "..", "apps", "desktop", "frontend", "src", "privacy", "registry.ts")
	data, err := os.ReadFile(frontendRegistryPath)
	if err != nil {
		t.Fatalf("failed to read frontend privacy registry at %s: %v", frontendRegistryPath, err)
	}
	content := string(data)

	for _, svc := range privacy.AllServices() {
		expectedID := fmt.Sprintf(`id: "%s"`, svc.ID)
		if !strings.Contains(content, expectedID) {
			t.Errorf("service %q is registered in Go (libs/core/privacy/registry.go) but missing %s in frontend registry (%s); user opt-out toggle will not be rendered!", svc.ID, expectedID, frontendRegistryPath)
		}

		expectedConfigKey := fmt.Sprintf(`configKey: "%s"`, svc.ConfigKey)
		if !strings.Contains(content, expectedConfigKey) {
			t.Errorf("service %q is missing matching %s in frontend registry (%s)", svc.ID, expectedConfigKey, frontendRegistryPath)
		}

		expectedCategory := fmt.Sprintf(`category: "%s"`, svc.Category)
		if !strings.Contains(content, expectedCategory) {
			t.Errorf("service %q is missing matching %s in frontend registry (%s)", svc.ID, expectedCategory, frontendRegistryPath)
		}

		for _, ep := range svc.Endpoints {
			if !strings.Contains(content, fmt.Sprintf(`"%s"`, ep)) {
				t.Errorf("service %q endpoint %q is missing from frontend registry (%s)", svc.ID, ep, frontendRegistryPath)
			}
		}
	}
}

// TestAST_NoUnguardedHTTPCallsInCore scans all non-test Go files in libs/core to ensure
// no code calls http.Get, http.Post, http.Head, http.PostForm, or uses http.DefaultClient
// directly, enforcing that all HTTP clients use configurable/privacy-guarded transports.
func TestAST_NoUnguardedHTTPCallsInCore(t *testing.T) {
	coreRoot := filepath.Join("..")
	forbiddenSelectors := map[string]bool{
		"Get":           true,
		"Post":          true,
		"Head":          true,
		"PostForm":      true,
		"DefaultClient": true,
	}

	err := filepath.Walk(coreRoot, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if info.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}

		fset := token.NewFileSet()
		node, parseErr := parser.ParseFile(fset, path, nil, 0)
		if parseErr != nil {
			t.Fatalf("failed to parse %s: %v", path, parseErr)
		}

		ast.Inspect(node, func(n ast.Node) bool {
			sel, ok := n.(*ast.SelectorExpr)
			if !ok {
				return true
			}
			ident, ok := sel.X.(*ast.Ident)
			if !ok || ident.Name != "http" {
				return true
			}
			if forbiddenSelectors[sel.Sel.Name] {
				pos := fset.Position(sel.Pos())
				t.Errorf("forbidden unguarded http.%s usage at %s:%d — use an *http.Client with privacy.NewGuardedTransport instead",
					sel.Sel.Name, path, pos.Line)
			}
			return true
		})

		return nil
	})
	if err != nil {
		t.Fatalf("failed walking libs/core: %v", err)
	}
}


