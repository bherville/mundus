package esoui

import (
	"fmt"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/logger"
)

type APICompatibility struct {
	Version string `json:"version"`
	Name    string `json:"name"`
}

// APICategory represents a category returned by the ESOUI categorylist.json endpoint.
type APICategory struct {
	ID        string   `json:"UICATID"`
	Title     string   `json:"UICATTitle"`
	Icon      string   `json:"UICATICON"`
	FileCount string   `json:"UICATFileCount"`
	ParentIDs []string `json:"UICATParentIDs"`
}

// APIAddon represents an addon as returned by the ESOUI filelist.json and filedetails.json endpoints.
type APIAddon struct {
	UIID            string             `json:"UID"`
	UIName          string             `json:"UIName"`
	UIAuthorName    string             `json:"UIAuthorName"`
	UIVersion       string             `json:"UIVersion"`
	UIDescription   string             `json:"UIDescription"`
	UICategory      string             `json:"UICATID"`
	UICompatibility []APICompatibility `json:"UICompatibility"`
	UIDate          int64              `json:"UIDate"`
	UIDownloadTotal string             `json:"UIDownloadTotal"`
	UIFileInfoURL   string             `json:"UIFileInfoURL"`
	UIDownload      string             `json:"UIDownload"`
	UIDir           []string           `json:"UIDir"`
	UIChangeLog     string             `json:"UIChangeLog"`
}

// ToAddonMetadata converts the API response structure to the domain entity.
func (a *APIAddon) ToAddonMetadata() domain.AddonMetadata {
	changeLog := a.UIChangeLog
	if changeLog == "None" {
		changeLog = ""
	}

	logger.Infof("Converting API addon %s to domain metadata", a.UIID)

	providerName := "esoui"
	if strings.HasPrefix(strings.ToLower(a.UIID), "mundus:") {
		providerName = "mundus"
	}

	// Generate the addon URL
	addonURL := ""
	if a.UIFileInfoURL != "" {
		addonURL = a.UIFileInfoURL
	} else if providerName == "esoui" {
		addonURL = fmt.Sprintf("%s/downloads/info%s.html", BaseURL, a.UIID)
	}

	// Ensure the URL ends with .html or similar so it's a valid ESOUI download page link
	if providerName == "esoui" && !strings.HasSuffix(addonURL, ".html") && !strings.HasSuffix(addonURL, ".htm") {
		addonURL = addonURL + ".html"
	}

	changelogURL := ""
	if providerName == "esoui" {
		if strings.HasSuffix(addonURL, ".html") {
			changelogURL = addonURL + "#changelog"
		} else {
			changelogURL = addonURL + "l#changelog" // Fallback if ends in .htm
		}
	}

	return domain.AddonMetadata{
		ID:           a.UIID,
		Name:         domain.CleanString(a.UIName),
		Author:       domain.CleanString(a.UIAuthorName),
		Version:      a.UIVersion,
		Description:  domain.CleanString(a.UIDescription),
		Category:     a.UICategory,
		DownloadURL:  a.UIDownload,
		URL:          addonURL,
		ChangeLog:    changeLog,
		ChangeLogURL: changelogURL,
		// ESOUI API doesn't provide structured dependencies in list.json
		// These typically need to be parsed from the addon manifest inside the ZIP.
		Dependencies: []string{},
		// Return Parsed Date
		LastUpdated: a.UIDate,
		ProviderName: providerName,
	}
}
