package manager

import (
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/esoparse"
)

// ParseReporterSavedVars parses the !MundusReporter.lua saved variables file
// and extracts all recorded Lua errors without regex via esoparse.
func ParseReporterSavedVars(svPath string) ([]domain.ErrorLogEntry, error) {
	entries, err := esoparse.ParseReporterSavedVars(svPath)
	if err != nil {
		return nil, err
	}

	res := make([]domain.ErrorLogEntry, 0, len(entries))
	for _, e := range entries {
		res = append(res, domain.ErrorLogEntry{
			Message:        e.Message,
			Timestamp:      e.Timestamp,
			Count:          e.Count,
			SuspectedAddon: e.SuspectedAddon,
		})
	}
	return res, nil
}
