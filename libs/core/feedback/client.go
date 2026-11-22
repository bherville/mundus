package feedback

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/buildconfig"
)

// Client sends user feedback tickets to the Mundus worker API using a privacy-guarded transport.
type Client struct {
	httpClient *http.Client
	baseURL    string
	authToken  string
}

// SetAuthToken configures an optional Mundus Account Bearer token for attributed feedback submission.
func (c *Client) SetAuthToken(token string) {
	c.authToken = strings.TrimSpace(token)
}

// NewClient creates a new feedback API client configured with the default Mundus worker base URL.
func NewClient() *Client {
	baseURL := strings.TrimRight(buildconfig.GetSocialBaseURL(), "/")
	return &Client{
		httpClient: &http.Client{
			Timeout: 15 * time.Second,
		},
		baseURL: baseURL,
	}
}

// SetBaseURL overrides the API base URL (used in tests and custom environments).
func (c *Client) SetBaseURL(baseURL string) {
	c.baseURL = strings.TrimRight(baseURL, "/")
}

// SetTransport configures the http.RoundTripper (e.g., privacy.NewGuardedTransport).
func (c *Client) SetTransport(rt http.RoundTripper) {
	if c.httpClient == nil {
		c.httpClient = &http.Client{
			Timeout: 15 * time.Second,
		}
	}
	c.httpClient.Transport = rt
}

// ValidateRequest ensures the feedback ticket contains required user input.
func ValidateRequest(req TicketRequest) error {
	if !IsValidCategory(req.Category) {
		return errors.New("feedback category is invalid")
	}
	title := strings.TrimSpace(req.Title)
	if len(title) < 3 {
		return errors.New("feedback title must be at least 3 characters")
	}
	if len(title) > 200 {
		return errors.New("feedback title must be 200 characters or fewer")
	}
	desc := strings.TrimSpace(req.Description)
	if len(desc) < 10 {
		return errors.New("feedback description must be at least 10 characters")
	}
	if len(desc) > 10000 {
		return errors.New("feedback description must be 10000 characters or fewer")
	}
	return nil
}

// Submit validates and posts a feedback ticket to the Mundus feedback endpoint.
func (c *Client) Submit(ctx context.Context, req TicketRequest) (*SubmitResponse, error) {
	if err := ValidateRequest(req); err != nil {
		return nil, err
	}

	// Ensure opted-out local metadata is stripped before serialization
	SanitizeAndPopulate(&req, req.AppVersion, time.Now())

	payload, err := json.Marshal(req)
	if err != nil {
		return nil, fmt.Errorf("failed to serialize feedback request: %w", err)
	}

	endpoint := c.resolveEndpoint()
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return nil, fmt.Errorf("failed to construct feedback request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "application/json")
	httpReq.Header.Set("X-Mundus-Client", "mundus-desktop")
	if c.authToken != "" {
		httpReq.Header.Set("Authorization", "Bearer "+c.authToken)
	}

	resp, err := c.httpClient.Do(httpReq)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return nil, fmt.Errorf("failed to read feedback response: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		var errObj struct {
			Error string `json:"error"`
			Code  string `json:"code"`
		}
		if json.Unmarshal(respBody, &errObj) == nil && errObj.Error != "" {
			if errObj.Code != "" {
				return nil, fmt.Errorf("%s (%s)", errObj.Error, errObj.Code)
			}
			return nil, errors.New(errObj.Error)
		}
		return nil, fmt.Errorf("feedback submission failed with HTTP %d", resp.StatusCode)
	}

	var out SubmitResponse
	if err := json.Unmarshal(respBody, &out); err != nil {
		return nil, fmt.Errorf("failed to parse feedback response: %w", err)
	}
	return &out, nil
}

func (c *Client) resolveEndpoint() string {
	base := strings.TrimRight(c.baseURL, "/")
	if strings.HasSuffix(base, "/api/v1") {
		return base + "/feedback"
	}
	if strings.HasSuffix(base, "/api") {
		return base + "/v1/feedback"
	}
	return base + "/api/v1/feedback"
}
