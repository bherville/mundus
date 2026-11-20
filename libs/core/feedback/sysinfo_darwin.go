//go:build darwin

package feedback

import (
	"fmt"
	"os/exec"
	"strconv"
	"strings"
)

func populatePlatformHardware(info *HardwareInfo) {
	if out, err := exec.Command("sw_vers", "-productVersion").Output(); err == nil {
		ver := strings.TrimSpace(string(out))
		if ver != "" {
			info.OSVersion = "macOS " + ver
		}
	}
	if out, err := exec.Command("sysctl", "-n", "machdep.cpu.brand_string").Output(); err == nil {
		if cpu := strings.TrimSpace(string(out)); cpu != "" {
			info.CPUModel = cpu
		}
	}
	if out, err := exec.Command("sysctl", "-n", "hw.memsize").Output(); err == nil {
		if bytesVal, err := strconv.ParseFloat(strings.TrimSpace(string(out)), 64); err == nil && bytesVal > 0 {
			info.MemoryGB = fmt.Sprintf("%.1f GB", bytesVal/(1024.0*1024.0*1024.0))
		}
	}
}
