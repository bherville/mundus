//go:build windows

package feedback

import (
	"fmt"
	"strconv"
	"strings"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows/registry"
)

type memoryStatusEx struct {
	dwLength                uint32
	dwMemoryLoad            uint32
	ullTotalPhys            uint64
	ullAvailPhys            uint64
	ullTotalPageFile        uint64
	ullAvailPageFile        uint64
	ullTotalVirtual         uint64
	ullAvailVirtual         uint64
	ullAvailExtendedVirtual uint64
}

func populatePlatformHardware(info *HardwareInfo) {
	if osVer := readWindowsOSVersion(); osVer != "" {
		info.OSVersion = osVer
	}
	if cpu := readWindowsCPUModel(); cpu != "" {
		info.CPUModel = cpu
	}
	if memGB := readWindowsMemoryGB(); memGB != "" {
		info.MemoryGB = memGB
	}
}

func readWindowsOSVersion() string {
	k, err := registry.OpenKey(registry.LOCAL_MACHINE, `SOFTWARE\Microsoft\Windows NT\CurrentVersion`, registry.QUERY_VALUE)
	if err != nil {
		return ""
	}
	defer k.Close()

	productName, _, _ := k.GetStringValue("ProductName")
	displayVer, _, _ := k.GetStringValue("DisplayVersion")
	buildStr, _, _ := k.GetStringValue("CurrentBuildNumber")

	// Windows 11 reports ProductName="Windows 10 ..." in registry unless build >= 22000
	if buildNum, err := strconv.Atoi(strings.TrimSpace(buildStr)); err == nil && buildNum >= 22000 {
		productName = strings.Replace(productName, "Windows 10", "Windows 11", 1)
	}

	var parts []string
	if strings.TrimSpace(productName) != "" {
		parts = append(parts, strings.TrimSpace(productName))
	}
	if strings.TrimSpace(displayVer) != "" {
		parts = append(parts, strings.TrimSpace(displayVer))
	}
	if strings.TrimSpace(buildStr) != "" {
		parts = append(parts, "Build "+strings.TrimSpace(buildStr))
	}
	return strings.Join(parts, " ")
}

func readWindowsCPUModel() string {
	k, err := registry.OpenKey(registry.LOCAL_MACHINE, `HARDWARE\DESCRIPTION\System\CentralProcessor\0`, registry.QUERY_VALUE)
	if err != nil {
		return ""
	}
	defer k.Close()

	cpu, _, err := k.GetStringValue("ProcessorNameString")
	if err != nil {
		return ""
	}
	return strings.TrimSpace(cpu)
}

func readWindowsMemoryGB() string {
	kernel32 := syscall.NewLazyDLL("kernel32.dll")
	proc := kernel32.NewProc("GlobalMemoryStatusEx")
	var mem memoryStatusEx
	mem.dwLength = uint32(unsafe.Sizeof(mem))
	ret, _, _ := proc.Call(uintptr(unsafe.Pointer(&mem)))
	if ret == 0 || mem.ullTotalPhys == 0 {
		return ""
	}
	gb := float64(mem.ullTotalPhys) / (1024.0 * 1024.0 * 1024.0)
	return fmt.Sprintf("%.1f GB", gb)
}
