//go:build linux

package feedback

import (
	"bufio"
	"fmt"
	"os"
	"strconv"
	"strings"
)

func populatePlatformHardware(info *HardwareInfo) {
	if pretty := readLinuxPrettyOSName("/etc/os-release"); pretty != "" {
		info.OSVersion = pretty
	}
	if cpu := readLinuxCPUModel("/proc/cpuinfo"); cpu != "" {
		info.CPUModel = cpu
	}
	if memGB := readLinuxMemoryGB("/proc/meminfo"); memGB != "" {
		info.MemoryGB = memGB
	}
}

func readLinuxPrettyOSName(path string) string {
	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if strings.HasPrefix(line, "PRETTY_NAME=") {
			val := strings.TrimPrefix(line, "PRETTY_NAME=")
			return strings.Trim(val, `"'`)
		}
	}
	return ""
}

func readLinuxCPUModel(path string) string {
	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "model name") || strings.HasPrefix(line, "Hardware") {
			if idx := strings.Index(line, ":"); idx != -1 {
				return strings.TrimSpace(line[idx+1:])
			}
		}
	}
	return ""
}

func readLinuxMemoryGB(path string) string {
	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "MemTotal:") {
			fields := strings.Fields(line)
			if len(fields) >= 2 {
				kb, err := strconv.ParseFloat(fields[1], 64)
				if err == nil && kb > 0 {
					gb := kb / (1024.0 * 1024.0)
					return fmt.Sprintf("%.1f GB", gb)
				}
			}
			break
		}
	}
	return ""
}
