package privacy_test

import (
	"errors"
	"net/http"
	"net/http/httptest"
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
	if len(services) != 5 {
		t.Fatalf("expected 5 registered services, got %d", len(services))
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

	unack := privacy.UnacknowledgedServices(baseline)
	if len(unack) != 1 || unack[0].ID != privacy.ServiceSocialSharing {
		t.Errorf("expected social_sharing to be unacknowledged with baseline map, got %+v", unack)
	}

	allAck := privacy.AllAcknowledgedMap()
	if len(allAck) != 5 {
		t.Errorf("expected 5 acknowledged in AllAcknowledgedMap, got %d", len(allAck))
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
