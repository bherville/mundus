//go:build !linux && !windows && !darwin

package feedback

func populatePlatformHardware(_ *HardwareInfo) {}
