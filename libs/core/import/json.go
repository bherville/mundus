package importaddon

import (
	"encoding/json"

	"github.com/mundus-app/mundus/libs/core/domain"
)

// JSONImporter implements Importer for JSON format.
type JSONImporter struct{}

func (i *JSONImporter) Import(data []byte) ([]domain.Addon, error) {
	var addons []domain.Addon
	err := json.Unmarshal(data, &addons)
	if err != nil {
		return nil, err
	}
	return addons, nil
}
