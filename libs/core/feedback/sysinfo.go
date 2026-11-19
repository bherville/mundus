package feedback

import (
	"fmt"
	"runtime"
	"strings"
)

// HardwareInfo holds non-PII local OS and hardware specifications for troubleshooting.
type HardwareInfo struct {
	OS        string `json:"os,omitempty"`
	Arch      string `json:"arch,omitempty"`
	OSVersion string `json:"os_version,omitempty"`
	CPUModel  string `json:"cpu_model,omitempty"`
	CPUCores  int    `json:"cpu_cores,omitempty"`
	MemoryGB  string `json:"memory_gb,omitempty"`
	Display   string `json:"display,omitempty"`
}

// DetectHardwareInfo collects non-identifying OS, CPU, and RAM details for the host machine.
func DetectHardwareInfo() HardwareInfo {
	info := HardwareInfo{
		OS:       runtime.GOOS,
		Arch:     runtime.GOARCH,
		CPUCores: runtime.NumCPU(),
	}
	populatePlatformHardware(&info)
	return info
}

// FormatSummary returns a concise single-line description of OS and hardware specs.
func (h HardwareInfo) FormatSummary() string {
	var parts []string
	if h.OS != "" || h.Arch != "" {
		plat := strings.Trim(fmt.Sprintf("%s/%s", h.OS, h.Arch), "/")
		if h.OSVersion != "" {
			plat = fmt.Sprintf("%s (%s)", plat, h.OSVersion)
		}
		parts = append(parts, plat)
	}
	if h.CPUModel != "" && h.CPUCores > 0 {
		parts = append(parts, fmt.Sprintf("%s (%d cores)", h.CPUModel, h.CPUCores))
	} else if h.CPUCores > 0 {
		parts = append(parts, fmt.Sprintf("%d CPU cores", h.CPUCores))
	}
	if h.MemoryGB != "" {
		parts = append(parts, fmt.Sprintf("%s RAM", h.MemoryGB))
	}
	if h.Display != "" {
		parts = append(parts, fmt.Sprintf("Display %s", h.Display))
	}
	return strings.Join(parts, " • ")
}
