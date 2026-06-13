package export

import (
	"encoding/json"
	"github.com/mundus-app/mundus/libs/core/domain"
)

// JSONExporter implements Exporter for JSON format.
type JSONExporter struct{}

func (e *JSONExporter) Format() Format {
	return FormatJSON
}

func (e *JSONExporter) Extension() string {
	return "*.json"
}

func (e *JSONExporter) DisplayName() string {
	return "JSON Files (*.json)"
}

func (e *JSONExporter) Export(addons []domain.Addon) ([]byte, error) {
	return json.MarshalIndent(addons, "", "  ")
}
