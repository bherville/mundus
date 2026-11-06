package privacy

import (
	"errors"
	"fmt"
	"net/http"
	"reflect"
	"strings"
)

// ErrServiceOptedOut is returned when a network request or action is blocked
// because the user opted out of the external service in privacy settings.
var ErrServiceOptedOut = errors.New("service is disabled in privacy settings")

// ServiceChecker checks whether a privacy service is enabled.
type ServiceChecker any

// Storer aliases ServiceChecker to allow passing storage implementations to transports.
type Storer = any

// IsEnabled determines if the specified service is enabled in the provided configuration.
func IsEnabled(target any, id ServiceID) bool {
	if target == nil {
		return false
	}

	// 1. Dereference pointer if necessary
	val := reflect.ValueOf(target)
	if val.Kind() == reflect.Pointer {
		if val.IsNil() {
			return false
		}
		val = val.Elem()
	}

	// 2. Inspect struct fields by ConfigKey tag or field name
	if val.Kind() == reflect.Struct {
		if svc, found := GetService(id); found && svc.ConfigKey != "" {
			typ := val.Type()
			for i := 0; i < val.NumField(); i++ {
				sf := typ.Field(i)
				if sf.Type.Kind() != reflect.Bool {
					continue
				}
				jsonTag := strings.Split(sf.Tag.Get("json"), ",")[0]
				mapTag := strings.Split(sf.Tag.Get("mapstructure"), ",")[0]
				if jsonTag == svc.ConfigKey || mapTag == svc.ConfigKey {
					return val.Field(i).Bool()
				}
			}
		}

		var fieldName string
		switch id {
		case ServiceShareShortener:
			fieldName = "ShareShortenerEnabled"
		case ServiceAppUpdates:
			fieldName = "AutoCheckUpdates"
		case ServiceAddonUpdates:
			fieldName = "AutoCheckAddonUpdates"
		case ServiceRemoteMedia:
			fieldName = "LoadRemoteMedia"
		case ServiceSocialSharing:
			fieldName = "SocialEnabled"
		}

		if fieldName != "" {
			f := val.FieldByName(fieldName)
			if f.IsValid() && f.Kind() == reflect.Bool {
				return f.Bool()
			}
		}
	}

	// 3. If target implements IsServiceEnabled
	if sc, ok := target.(interface{ IsServiceEnabled(ServiceID) bool }); ok {
		return sc.IsServiceEnabled(id)
	}

	// Default fallback to service definition default
	if svc, found := GetService(id); found {
		return svc.DefaultBool
	}
	return false
}

// ApplyStructDefaults populates boolean fields on a configuration struct pointer
// matching registered privacy service ConfigKeys with their DefaultBool values.
func ApplyStructDefaults(target any) {
	val := reflect.ValueOf(target)
	if val.Kind() != reflect.Pointer || val.IsNil() {
		return
	}
	elem := val.Elem()
	if elem.Kind() != reflect.Struct {
		return
	}
	typ := elem.Type()
	for _, svc := range allRegisteredServices {
		if svc.ConfigKey == "" {
			continue
		}
		for i := 0; i < elem.NumField(); i++ {
			sf := typ.Field(i)
			if sf.Type.Kind() != reflect.Bool || !elem.Field(i).CanSet() {
				continue
			}
			jsonTag := strings.Split(sf.Tag.Get("json"), ",")[0]
			mapTag := strings.Split(sf.Tag.Get("mapstructure"), ",")[0]
			if jsonTag == svc.ConfigKey || mapTag == svc.ConfigKey {
				elem.Field(i).SetBool(svc.DefaultBool)
				break
			}
		}
	}
}

// RequireEnabled returns ErrServiceOptedOut if the service is not enabled.
func RequireEnabled(target any, id ServiceID) error {
	if !IsEnabled(target, id) {
		return fmt.Errorf("%s: %w", id, ErrServiceOptedOut)
	}
	return nil
}

// GuardedTransport is an http.RoundTripper that blocks outbound HTTP egress
// when the governed external service is disabled by the user.
type GuardedTransport struct {
	base      http.RoundTripper
	checker   ServiceChecker
	serviceID ServiceID
}

// NewGuardedTransport wraps an existing http.RoundTripper with privacy policy enforcement.
func NewGuardedTransport(base http.RoundTripper, checker ServiceChecker, serviceID ServiceID) http.RoundTripper {
	if base == nil {
		base = http.DefaultTransport
	}
	return &GuardedTransport{
		base:      base,
		checker:   checker,
		serviceID: serviceID,
	}
}

// RoundTrip executes the HTTP request if the privacy service is enabled; otherwise it blocks egress.
func (g *GuardedTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	if g.checker != nil {
		enabled := false
		if sc, ok := g.checker.(interface{ IsServiceEnabled(ServiceID) bool }); ok {
			enabled = sc.IsServiceEnabled(g.serviceID)
		} else {
			// Check if checker has a GetConfig() method
			val := reflect.ValueOf(g.checker)
			method := val.MethodByName("GetConfig")
			if method.IsValid() && method.Type().NumIn() == 0 && method.Type().NumOut() >= 1 {
				out := method.Call(nil)
				if len(out) == 2 && !out[1].IsNil() {
					enabled = false
				} else {
					enabled = IsEnabled(out[0].Interface(), g.serviceID)
				}
			} else {
				enabled = IsEnabled(g.checker, g.serviceID)
			}
		}

		if !enabled {
			return nil, fmt.Errorf("outbound egress to %s blocked: %w", req.URL.String(), ErrServiceOptedOut)
		}
	}
	return g.base.RoundTrip(req)
}
