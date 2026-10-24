package share

import (
	"bytes"
	"compress/gzip"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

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

// ShortenRequest represents the JSON request sent to the shortener API.
type ShortenRequest struct {
	Type string   `json:"type"`
	ID   string   `json:"id,omitempty"`
	IDs  []string `json:"ids,omitempty"`
}

// ShortenResponse represents the JSON response from the shortener API.
type ShortenResponse struct {
	ShortURL  string `json:"short_url"`
	Slug      string `json:"slug"`
	Type      string `json:"type"`
	Count     int    `json:"count"`
	ExpiresAt int64  `json:"expires_at,omitempty"`
	Error     string `json:"error,omitempty"`
}

// ShortenHTTPClient is the HTTP client used to interact with the URL shortener API.
var ShortenHTTPClient = &http.Client{
	Timeout: 2500 * time.Millisecond,
}

// ShortenPayload sends a payload to the shortener API.
func ShortenPayload(reqBody ShortenRequest) (string, error) {
	endpoint := buildconfig.GetShortenEndpoint()
	if endpoint == "" {
		return "", errors.New("shorten endpoint not configured")
	}

	payloadBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", err
	}

	req, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(payloadBytes))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Mundus-Client", "mundus-desktop")

	resp, err := ShortenHTTPClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("shorten request failed with status: %d", resp.StatusCode)
	}

	var res ShortenResponse
	reader := io.LimitReader(resp.Body, 64*1024)
	if err := json.NewDecoder(reader).Decode(&res); err != nil {
		return "", fmt.Errorf("failed to decode shortener response: %w", err)
	}

	if res.ShortURL == "" {
		return "", errors.New("empty short URL in response")
	}

	return res.ShortURL, nil
}

// ShortenList sends an addon list to the shortener API.
func ShortenList(ids []string) (string, error) {
	return ShortenPayload(ShortenRequest{
		Type: "list",
		IDs:  ids,
	})
}

// ShortenAddon sends a single addon ID to the shortener API.
func ShortenAddon(id string) (string, error) {
	return ShortenPayload(ShortenRequest{
		Type: "addon",
		ID:   id,
	})
}

// BuildAddonURI builds a mundus://install/<id> custom URI for a single addon.
func BuildAddonURI(addonID string) (string, error) {
	id := manager.ParseAddonID(addonID)
	if id == "" {
		return "", errors.New("invalid or empty addon ID")
	}
	return fmt.Sprintf("%s://install/%s", Scheme, id), nil
}

// BuildAddonWebLinkDirect builds an unshortened HTTPS web landing link (e.g. https://apps.bherville.com/mundus/s/a/<id>).
func BuildAddonWebLinkDirect(baseURL, addonID string) (string, error) {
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

// BuildAddonWebLink builds an HTTPS web landing link, attempting to obtain a short link with graceful fallback to the direct link.
func BuildAddonWebLink(baseURL, addonID string) (string, error) {
	id := manager.ParseAddonID(addonID)
	if id == "" {
		return "", errors.New("invalid or empty addon ID")
	}

	// Attempt short URL generation
	if shortURL, err := ShortenAddon(id); err == nil && shortURL != "" {
		return shortURL, nil
	}

	// Graceful fallback to direct link
	return BuildAddonWebLinkDirect(baseURL, id)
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

// BuildListWebLinkDirect builds an unshortened HTTPS web landing link with query parameters.
func BuildListWebLinkDirect(baseURL string, validIDs []string) (string, error) {
	if baseURL == "" {
		baseURL = buildconfig.GetShareBaseURL()
	}
	baseURL = strings.TrimRight(baseURL, "/")

	queryString, err := encodeListQuery(validIDs)
	if err != nil {
		return "", err
	}

	return fmt.Sprintf("%s/l?%s", baseURL, queryString), nil
}

// BuildListWebLink builds an HTTPS web landing link, attempting to obtain a short link with graceful fallback to the direct link.
func BuildListWebLink(baseURL string, addonIDs []string) (string, error) {
	validIDs, err := sanitizeIDList(addonIDs)
	if err != nil {
		return "", err
	}

	// Attempt short URL generation
	if shortURL, err := ShortenList(validIDs); err == nil && shortURL != "" {
		return shortURL, nil
	}

	// Graceful fallback to direct link
	return BuildListWebLinkDirect(baseURL, validIDs)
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

		// Look for /s/x/<slug>
		for i, part := range parts {
			if part == "x" && i+1 < len(parts) {
				slug := parts[i+1]
				return ResolveShortLink(slug)
			}
		}

		// Look for /s/<slug> (length 2 parts: ["s", slug])
		if len(parts) == 2 && parts[0] == "s" && parts[1] != "l" && parts[1] != "a" && parts[1] != "api" {
			slug := parts[1]
			return ResolveShortLink(slug)
		}

		// Look for direct /mundus/s/<id>
		if len(parts) == 3 && parts[0] == "mundus" && parts[1] == "s" && parts[2] != "l" && parts[2] != "api" && parts[2] != "appicon.png" {
			id := manager.ParseAddonID(parts[2])
			if id != "" {
				return &SharePayload{
					Kind:    KindSingleAddon,
					AddonID: id,
				}, nil
			}
		}

		// Look for /s/l or /l (list share)
		if len(parts) > 0 && parts[len(parts)-1] == "l" {
			rawQuery := u.RawQuery
			if rawQuery == "" {
				rawQuery = u.Fragment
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
	lowerCleaned := strings.ToLower(cleaned)
	if strings.HasPrefix(lowerCleaned, "install/") {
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

	// Match import?... or import/?... or import#... or import/#... or list?...
	for _, prefix := range []string{"import", "list"} {
		if strings.HasPrefix(lowerCleaned, prefix) {
			rest := cleaned[len(prefix):]
			rest = strings.TrimPrefix(rest, "/")
			if strings.HasPrefix(rest, "?") || strings.HasPrefix(rest, "#") {
				return parseListQuery(rest)
			}
		}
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
	rawQuery = strings.TrimSuffix(rawQuery, "/")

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

// ResolveShortLink resolves a short slug by calling the resolve API.
func ResolveShortLink(slug string) (*SharePayload, error) {
	if slug == "" {
		return nil, errors.New("empty slug")
	}

	// Fast path for stateless slugs (can be resolved offline with zero network latency)
	if strings.HasPrefix(slug, "a_") {
		id := manager.ParseAddonID(slug[2:])
		if id != "" {
			return &SharePayload{
				Kind:    KindSingleAddon,
				AddonID: id,
			}, nil
		}
	}
	if strings.HasPrefix(slug, "l_") {
		rawB64 := slug[2:]
		if decompressed, err := decompressIDs(rawB64); err == nil {
			if validIDs, err := sanitizeIDList(decompressed); err == nil {
				return &SharePayload{
					Kind:     KindAddonList,
					AddonIDs: validIDs,
				}, nil
			}
		}
	}

	resolveBase := strings.TrimRight(buildconfig.GetShareBaseURL(), "/")
	resolveURL := fmt.Sprintf("%s/api/resolve/%s", resolveBase, url.PathEscape(slug))

	req, err := http.NewRequest(http.MethodGet, resolveURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("X-Mundus-Client", "mundus-desktop")

	resp, err := ShortenHTTPClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to resolve short link: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return nil, fmt.Errorf("short link not found or expired: %s", slug)
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("short link resolution failed with status: %d", resp.StatusCode)
	}

	var res struct {
		Type  string   `json:"type"`
		ID    string   `json:"id"`
		IDs   []string `json:"ids"`
		Error string   `json:"error"`
	}

	reader := io.LimitReader(resp.Body, 64*1024)
	if err := json.NewDecoder(reader).Decode(&res); err != nil {
		return nil, fmt.Errorf("failed to parse resolved short link payload: %w", err)
	}

	if res.Type == "addon" {
		id := manager.ParseAddonID(res.ID)
		if id == "" {
			return nil, errors.New("resolved addon ID is invalid")
		}
		return &SharePayload{
			Kind:    KindSingleAddon,
			AddonID: id,
		}, nil
	}

	if res.Type == "list" {
		validIDs, err := sanitizeIDList(res.IDs)
		if err != nil {
			return nil, fmt.Errorf("resolved addon list is invalid: %w", err)
		}
		return &SharePayload{
			Kind:     KindAddonList,
			AddonIDs: validIDs,
		}, nil
	}

	return nil, fmt.Errorf("unknown resolved share type: %s", res.Type)
}

