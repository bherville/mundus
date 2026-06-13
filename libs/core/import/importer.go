package importaddon

import (
	"fmt"
	"path/filepath"
	"strings"

	"github.com/mundus-app/mundus/libs/core/domain"
)

// Importer defines the interface for parsing addon files.
type Importer interface {
	Import(data []byte) ([]domain.Addon, error)
}

// GetImporter returns an importer instance based on the file extension.
func GetImporter(filePath string) (Importer, error) {
	ext := strings.ToLower(filepath.Ext(filePath))
	switch ext {
	case ".json":
		return &JSONImporter{}, nil
	case ".csv":
		return &CSVImporter{}, nil
	default:
		return nil, fmt.Errorf("unsupported import format: %s", ext)
	}
}
