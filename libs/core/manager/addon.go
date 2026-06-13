package manager

import "github.com/mundus-app/mundus/libs/core/domain"

// Re-export domain types to maintain consistent public API.
// Consumers of the manager package can use these types directly.
type AddonStatus = domain.AddonStatus
type AddonMetadata = domain.AddonMetadata
type Addon = domain.Addon

const (
	StatusInstalled   = domain.StatusInstalled
	StatusAvailable   = domain.StatusAvailable
	StatusUpdateReady = domain.StatusUpdateReady
)
