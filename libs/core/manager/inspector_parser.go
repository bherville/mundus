package manager

import (
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/esoparse"
)

// ParseInspectorSavedVars parses the !MundusInspector.lua saved variables file
// and extracts all recorded ZO hook registrations and call counts without regex via esoparse.
func ParseInspectorSavedVars(svPath string) ([]domain.HookCollision, error) {
	collisions, err := esoparse.ParseInspectorSavedVars(svPath)
	if err != nil {
		return nil, err
	}

	res := make([]domain.HookCollision, 0, len(collisions))
	for _, c := range collisions {
		callers := make([]domain.HookCaller, 0, len(c.Callers))
		for _, caller := range c.Callers {
			callers = append(callers, domain.HookCaller{
				Addon:     caller.Addon,
				Line:      caller.Line,
				Count:     caller.Count,
				Timestamp: caller.Timestamp,
			})
		}
		res = append(res, domain.HookCollision{
			Target:  c.Target,
			Type:    c.Type,
			Callers: callers,
		})
	}
	return res, nil
}
