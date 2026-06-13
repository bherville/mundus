package importaddon

import (
	"bytes"
	"encoding/csv"
	"strings"

	"github.com/mundus-app/mundus/libs/core/domain"
)

// CSVImporter implements Importer for CSV format.
type CSVImporter struct{}

func (i *CSVImporter) Import(data []byte) ([]domain.Addon, error) {
	reader := csv.NewReader(bytes.NewReader(data))
	
	// Read header
	headers, err := reader.Read()
	if err != nil {
		return nil, err
	}

	// Map header indices
	headerMap := make(map[string]int)
	for idx, h := range headers {
		headerMap[strings.TrimSpace(h)] = idx
	}

	var addons []domain.Addon

	// Read rows
	for {
		record, err := reader.Read()
		if err != nil {
			break // EOF or error
		}

		addon := domain.Addon{
			Metadata: domain.AddonMetadata{},
		}

		if idx, ok := headerMap["Name"]; ok && idx < len(record) {
			addon.Metadata.Name = record[idx]
		}
		if idx, ok := headerMap["Author"]; ok && idx < len(record) {
			addon.Metadata.Author = record[idx]
		}
		if idx, ok := headerMap["Version"]; ok && idx < len(record) {
			addon.Metadata.Version = record[idx]
		}
		if idx, ok := headerMap["Status"]; ok && idx < len(record) {
			addon.Status = domain.AddonStatus(record[idx])
		}
		if idx, ok := headerMap["Installed Path"]; ok && idx < len(record) {
			addon.InstalledPath = record[idx]
		}
		if idx, ok := headerMap["ESOUI ID"]; ok && idx < len(record) {
			addon.Metadata.ID = record[idx]
		}
		if idx, ok := headerMap["Dependencies"]; ok && idx < len(record) {
			depsStr := record[idx]
			if depsStr != "" {
				deps := strings.Split(depsStr, "; ")
				addon.Metadata.Dependencies = deps
			}
		}
		if idx, ok := headerMap["Ignored"]; ok && idx < len(record) {
			if strings.ToLower(record[idx]) == "true" {
				addon.Metadata.Ignored = true
			}
		}

		addons = append(addons, addon)
	}

	return addons, nil
}
