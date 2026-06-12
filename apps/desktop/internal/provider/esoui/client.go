package esoui

import (
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/PuerkitoBio/goquery"
)

// Client is an HTTP client wrapper for scraping ESOUI.
type Client struct {
	http    *http.Client
	baseURL string
}

// NewClient creates a new scraper client configured for ESOUI.
func NewClient() *Client {
	return &Client{
		http: &http.Client{
			Timeout: 15 * time.Second,
		},
		baseURL: "https://www.esoui.com/downloads",
	}
}

// do creates and executes an HTTP request with generic headers to mimic a browser.
func (c *Client) do(req *http.Request) (*http.Response, error) {
	req.Header.Set("User-Agent", "Mundus/1.0.0")
	req.Header.Set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8")
	req.Header.Set("Accept-Language", "en-US,en;q=0.5")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}

	if resp.StatusCode == http.StatusNotFound {
		defer resp.Body.Close()
		return nil, fmt.Errorf("404 Not Found: addon not found")
	}

	if resp.StatusCode != http.StatusOK {
		defer resp.Body.Close()
		return nil, fmt.Errorf("unexpected status code: %d", resp.StatusCode)
	}

	return resp, nil
}

// GetDetails scrapes full metadata for a single addon by ID.
func (c *Client) GetDetails(id string) (*APIAddon, error) {
	req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("%s/info%s", c.baseURL, id), nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	doc, err := goquery.NewDocumentFromReader(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to parse HTML: %w", err)
	}

	addon := &APIAddon{
		UIID: id,
	}

	// Title
	titleRaw := doc.Find("title").Text()
	parts := strings.SplitN(titleRaw, ":", 2)
	addon.UIName = strings.TrimSpace(parts[0])

	if addon.UIName == "" || strings.Contains(addon.UIName, "Elder Scrolls Online AddOns") {
		return nil, fmt.Errorf("invalid addon page or addon deleted")
	}

	// Version
	versionRaw := doc.Find("#version").Text()
	addon.UIVersion = strings.TrimPrefix(strings.TrimSpace(versionRaw), "Version: ")

	// Author
	authorRaw := doc.Find("#author a b").First().Text()
	if authorRaw == "" {
		authorRaw = doc.Find("#author a").First().Text()
	}
	addon.UIAuthorName = authorRaw

	// We don't have download URL yet, we'll fetch it in Download() via landing.php
	return addon, nil
}

// Download fetches the raw ZIP archive for an addon by scraping landing.php for the CDN link.
func (c *Client) Download(id string) ([]byte, error) {
	// Step 1: Hit landing.php to get the CDN iframe
	req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("%s/landing.php?fileid=%s", c.baseURL, id), nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	doc, err := goquery.NewDocumentFromReader(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to parse landing HTML: %w", err)
	}

	// Find the iframe src containing "cdn.esoui.com"
	var cdnURL string
	doc.Find("iframe").Each(func(i int, s *goquery.Selection) {
		src, _ := s.Attr("src")
		if strings.Contains(src, "cdn.esoui.com/downloads/") {
			cdnURL = src
		}
	})

	if cdnURL == "" {
		return nil, fmt.Errorf("could not find CDN download link on landing page")
	}

	// Step 2: Download from the CDN
	dlReq, err := http.NewRequest(http.MethodGet, cdnURL, nil)
	if err != nil {
		return nil, err
	}
	dlReq.Header.Set("User-Agent", "Mundus/1.0.0")

	dlResp, err := c.http.Do(dlReq)
	if err != nil {
		return nil, err
	}
	defer dlResp.Body.Close()

	if dlResp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("CDN download failed with status: %d", dlResp.StatusCode)
	}

	return io.ReadAll(dlResp.Body)
}

// Search queries ESOUI and returns a list of potential matches.
func (c *Client) Search(query string) ([]APIAddon, error) {
	req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("https://www.esoui.com/downloads/search.php?search=%s", url.QueryEscape(query)), nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	doc, err := goquery.NewDocumentFromReader(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to parse search HTML: %w", err)
	}

	if strings.HasPrefix(resp.Request.URL.Path, "/downloads/info") {
		// ESOUI redirected directly to the addon page (meaning there was exactly 1 match)
		titleRaw := doc.Find("title").Text()
		parts := strings.SplitN(titleRaw, ":", 2)
		name := strings.TrimSpace(parts[0])

		match := regexp.MustCompile(`info(\d+)`).FindStringSubmatch(resp.Request.URL.Path)
		id := ""
		if len(match) > 1 {
			id = match[1]
		}

		if id != "" && name != "" {
			return []APIAddon{{UIID: id, UIName: name}}, nil
		}
	}

	var results []APIAddon
	// Find all links to fileinfo.php
	doc.Find("a[href^='fileinfo.php']").Each(func(i int, s *goquery.Selection) {
		href, _ := s.Attr("href")
		// extract id from href
		parts := strings.Split(href, "id=")
		if len(parts) == 2 {
			id := parts[1]
			// The author might be in the next column, but it's hard to parse reliably without strict DOM mapping.
			// The Addon Name is the text of the link.
			name := strings.TrimSpace(s.Text())
			if id != "" && name != "" {
				results = append(results, APIAddon{
					UIID:   id,
					UIName: name,
				})
			}
		}
	})

	return results, nil
}
