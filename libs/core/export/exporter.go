package export

import (
	"fmt"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

// Format represents an export file format.
type Format string

const (
	FormatJSON     Format = "json"
	FormatCSV      Format = "csv"
	FormatMarkdown Format = "markdown"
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
	switch strings.ToLower(strings.TrimSpace(format)) {
	case string(FormatJSON):
		return &JSONExporter{}, nil
	case string(FormatCSV):
		return &CSVExporter{}, nil
	case string(FormatMarkdown), "md", "ai-markdown":
		return &AIMarkdownExporter{}, nil
	default:
		return nil, fmt.Errorf("unsupported export format: %s", format)
	}
}
