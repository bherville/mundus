package esoui

import "github.com/mundus-app/mundus/libs/core/domain"

// APIAddon represents an addon as returned by the ESOUI list.json endpoint.
type APIAddon struct {
	UIID            string `json:"UIID"`
	UIName          string `json:"UIName"`
	UIAuthorName    string `json:"UIAuthorName"`
	UIVersion       string `json:"UIVersion"`
	UIDescription   string `json:"UIDescription"`
	UICategory      string `json:"UICategory"`
	UICompatibility string `json:"UICompatibility"`
	UIDate          string `json:"UIDate"`
	UIDownloadTotal string `json:"UIDownloadTotal"`
	UIFileInfoURL   string `json:"UIFileInfoURL"`
	UIDownload      string `json:"UIDownload"`
	UIDir           string `json:"UIDir"`
}

// ToAddonMetadata converts the API response structure to the domain entity.
func (a *APIAddon) ToAddonMetadata() domain.AddonMetadata {
	return domain.AddonMetadata{
		ID:          a.UIID,
		Name:        domain.CleanString(a.UIName),
		Author:      domain.CleanString(a.UIAuthorName),
		Version:     a.UIVersion,
		Description: domain.CleanString(a.UIDescription),
		Category:    a.UICategory,
		DownloadURL: a.UIDownload,
		// ESOUI API doesn't provide structured dependencies in list.json
		// These typically need to be parsed from the addon manifest inside the ZIP.
		Dependencies: []string{},
	}
}
