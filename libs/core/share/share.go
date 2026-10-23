package share

import (
	"bytes"
	"compress/gzip"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/url"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/buildconfig"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/manager"
)

const (
	// Scheme is the custom protocol scheme for Mundus.
	Scheme = "mundus"

	// MaxAddonIDs is the maximum number of addon IDs allowed in a single share link.
	MaxAddonIDs = 500

	// MaxPayloadBytes is the maximum allowed size (64KB) for raw or decompressed payloads.
	MaxPayloadBytes = 64 * 1024
)

// Kind represents the type of share payload.
type Kind string

const (
	KindSingleAddon Kind = "addon"
	KindAddonList   Kind = "list"
)

// SharePayload holds the parsed content from a share link or URI.
type SharePayload struct {
	Kind     Kind     `json:"kind"`
	AddonID  string   `json:"addon_id,omitempty"`
	AddonIDs []string `json:"addon_ids,omitempty"`
}

// BuildAddonURI builds a mundus://install/<id> custom URI for a single addon.
func BuildAddonURI(addonID string) (string, error) {
	id := manager.ParseAddonID(addonID)
	if id == "" {
		return "", errors.New("invalid or empty addon ID")
	}
	return fmt.Sprintf("%s://install/%s", Scheme, id), nil
}

// BuildAddonWebLink builds an HTTPS web landing link (e.g. https://apps.bherville.com/mundus/s/a/<id>).
func BuildAddonWebLink(baseURL, addonID string) (string, error) {
	if baseURL == "" {
		baseURL = buildconfig.GetShareBaseURL()
	}
	baseURL = strings.TrimRight(baseURL, "/")

	id := manager.ParseAddonID(addonID)
	if id == "" {
		return "", errors.New("invalid or empty addon ID")
	}
	return fmt.Sprintf("%s/a/%s", baseURL, id), nil
}

// FilterShareableAddons returns a deduplicated list of valid addon IDs and the count of skipped unmanaged addons.
func FilterShareableAddons(addons []domain.Addon) (ids []string, skippedCount int) {
	seen := make(map[string]bool)
	for _, addon := range addons {
		id := manager.ParseAddonID(addon.Metadata.ID)
		if id == "" {
			skippedCount++
			continue
		}
		if !seen[id] {
			seen[id] = true
			ids = append(ids, id)
		}
	}
	return ids, skippedCount
}

// BuildListURI builds a mundus://import URI with comma-separated IDs or gzip-compressed data.
func BuildListURI(addonIDs []string) (string, error) {
	validIDs, err := sanitizeIDList(addonIDs)
	if err != nil {
		return "", err
	}

	queryString, err := encodeListQuery(validIDs)
	if err != nil {
		return "", err
	}

	return fmt.Sprintf("%s://import?%s", Scheme, queryString), nil
}

// BuildListWebLink builds an HTTPS web landing link with query parameters stored in the URL fragment.
func BuildListWebLink(baseURL string, addonIDs []string) (string, error) {
	if baseURL == "" {
		baseURL = buildconfig.GetShareBaseURL()
	}
	baseURL = strings.TrimRight(baseURL, "/")

	validIDs, err := sanitizeIDList(addonIDs)
	if err != nil {
		return "", err
	}

	queryString, err := encodeListQuery(validIDs)
	if err != nil {
		return "", err
	}

	// Fragment ensures the addon list payload does not hit the web server logs
	return fmt.Sprintf("%s/l#%s", baseURL, queryString), nil
}

// Parse extracts and validates a SharePayload from a mundus:// URI or HTTPS web share URL.
func Parse(rawInput string) (*SharePayload, error) {
	input := strings.TrimSpace(rawInput)
	if input == "" {
		return nil, errors.New("empty share link")
	}

	// Unescape double URL encoding if present
	for i := 0; i < 2; i++ {
		if decoded, err := url.QueryUnescape(input); err == nil && decoded != input {
			input = strings.TrimSpace(decoded)
		} else {
			break
		}
	}

	// 1. Check for HTTPS / HTTP web share links
	if strings.HasPrefix(strings.ToLower(input), "http://") || strings.HasPrefix(strings.ToLower(input), "https://") {
		u, err := url.Parse(input)
		if err != nil {
			return nil, fmt.Errorf("invalid URL: %w", err)
		}

		path := strings.Trim(u.Path, "/")
		parts := strings.Split(path, "/")

		// Look for /s/a/<id> or /a/<id>
		for i, part := range parts {
			if part == "a" && i+1 < len(parts) {
				addonID := strings.Join(parts[i+1:], "/")
				id := manager.ParseAddonID(addonID)
				if id == "" {
					return nil, errors.New("invalid addon ID in web link")
				}
				return &SharePayload{
					Kind:    KindSingleAddon,
					AddonID: id,
				}, nil
			}
		}

		// Look for /s/l or /l (list share)
		if len(parts) > 0 && parts[len(parts)-1] == "l" {
			rawQuery := u.Fragment
			if rawQuery == "" {
				rawQuery = u.RawQuery
			}
			return parseListQuery(rawQuery)
		}

		return nil, fmt.Errorf("unrecognized Mundus web link path: %s", u.Path)
	}

	// 2. Check for mundus:// or bare action
	cleaned := input
	if strings.HasPrefix(strings.ToLower(cleaned), Scheme+"://") {
		cleaned = cleaned[len(Scheme)+3:]
	} else if strings.HasPrefix(strings.ToLower(cleaned), Scheme+":") {
		cleaned = cleaned[len(Scheme)+1:]
	}

	cleaned = strings.TrimLeft(cleaned, "/")

	// Match install/<id>
	if strings.HasPrefix(strings.ToLower(cleaned), "install/") {
		addonID := strings.TrimSpace(cleaned[len("install/"):])
		addonID = strings.Trim(addonID, "/")
		id := manager.ParseAddonID(addonID)
		if id == "" {
			return nil, errors.New("invalid addon ID in install URI")
		}
		return &SharePayload{
			Kind:    KindSingleAddon,
			AddonID: id,
		}, nil
	}

	// Match import?...
	if strings.HasPrefix(strings.ToLower(cleaned), "import?") || strings.HasPrefix(strings.ToLower(cleaned), "import#") {
		queryPart := cleaned[len("import?"): ]
		return parseListQuery(queryPart)
	}

	return nil, fmt.Errorf("unknown Mundus URI or link format: %s", rawInput)
}

func sanitizeIDList(addonIDs []string) ([]string, error) {
	if len(addonIDs) == 0 {
		return nil, errors.New("no addon IDs provided")
	}

	seen := make(map[string]bool)
	var validIDs []string

	for _, raw := range addonIDs {
		id := manager.ParseAddonID(raw)
		if id != "" && !seen[id] {
			seen[id] = true
			validIDs = append(validIDs, id)
		}
	}

	if len(validIDs) == 0 {
		return nil, errors.New("no valid addon IDs found")
	}
	if len(validIDs) > MaxAddonIDs {
		return nil, fmt.Errorf("addon list exceeds maximum limit of %d addons", MaxAddonIDs)
	}

	return validIDs, nil
}

func encodeListQuery(ids []string) (string, error) {
	joined := strings.Join(ids, ",")
	// Use simple comma-separated query if small enough
	if len(ids) <= 30 && len(joined) <= 1000 {
		v := url.Values{}
		v.Set("v", "1")
		v.Set("ids", joined)
		return v.Encode(), nil
	}

	// Otherwise, compress JSON IDs with gzip + base64url
	compressed, err := compressIDs(ids)
	if err != nil {
		return "", fmt.Errorf("failed to compress addon IDs: %w", err)
	}

	v := url.Values{}
	v.Set("v", "1")
	v.Set("data", compressed)
	return v.Encode(), nil
}

func parseListQuery(rawQuery string) (*SharePayload, error) {
	rawQuery = strings.TrimPrefix(rawQuery, "?")
	rawQuery = strings.TrimPrefix(rawQuery, "#")

	vals, err := url.ParseQuery(rawQuery)
	if err != nil {
		return nil, fmt.Errorf("failed to parse share query parameters: %w", err)
	}

	var rawIDs []string

	if dataVal := vals.Get("data"); dataVal != "" {
		decompressed, err := decompressIDs(dataVal)
		if err != nil {
			return nil, fmt.Errorf("failed to decompress share payload: %w", err)
		}
		rawIDs = decompressed
	} else if idsVal := vals.Get("ids"); idsVal != "" {
		rawIDs = strings.Split(idsVal, ",")
	} else {
		return nil, errors.New("missing 'ids' or 'data' parameter in share link")
	}

	validIDs, err := sanitizeIDList(rawIDs)
	if err != nil {
		return nil, err
	}

	return &SharePayload{
		Kind:     KindAddonList,
		AddonIDs: validIDs,
	}, nil
}

func compressIDs(ids []string) (string, error) {
	b, err := json.Marshal(ids)
	if err != nil {
		return "", err
	}
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	if _, err := gz.Write(b); err != nil {
		return "", err
	}
	if err := gz.Close(); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(buf.Bytes()), nil
}

func decompressIDs(encoded string) ([]string, error) {
	if len(encoded) > MaxPayloadBytes {
		return nil, errors.New("encoded payload exceeds maximum size limit")
	}

	data, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		// Fallback to standard URLEncoding or standard StdEncoding if padded
		data, err = base64.URLEncoding.DecodeString(encoded)
		if err != nil {
			data, err = base64.StdEncoding.DecodeString(encoded)
			if err != nil {
				return nil, fmt.Errorf("invalid base64 encoding: %w", err)
			}
		}
	}

	if len(data) > MaxPayloadBytes {
		return nil, errors.New("payload data exceeds maximum size limit")
	}

	gz, err := gzip.NewReader(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("invalid gzip data: %w", err)
	}
	defer gz.Close()

	decompressed, err := io.ReadAll(io.LimitReader(gz, MaxPayloadBytes))
	if err != nil {
		return nil, fmt.Errorf("failed to decompress data: %w", err)
	}

	var ids []string
	if err := json.Unmarshal(decompressed, &ids); err != nil {
		return nil, fmt.Errorf("failed to parse decompressed JSON: %w", err)
	}

	return ids, nil
}

