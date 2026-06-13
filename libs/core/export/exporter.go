package export

import (
	"fmt"
	"github.com/mundus-app/mundus/libs/core/domain"
)

// Format represents an export file format.
type Format string

const (
	FormatJSON Format = "json"
	FormatCSV  Format = "csv"
)

// Exporter defines the interface for an export generator.
type Exporter interface {
	Format() Format
	Extension() string
	DisplayName() string
	Export(addons []domain.Addon) ([]byte, error)
}

// GetExporter returns an exporter instance for the given format.
func GetExporter(format string) (Exporter, error) {
	switch Format(format) {
	case FormatJSON:
		return &JSONExporter{}, nil
	case FormatCSV:
		return &CSVExporter{}, nil
	default:
		return nil, fmt.Errorf("unsupported export format: %s", format)
	}
}
