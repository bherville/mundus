package esovendors

import (
	"fmt"
	"time"
)

// VendorScheduleStatus reports active/inactive state and countdown metrics.
type VendorScheduleStatus struct {
	VendorID          VendorID      `json:"vendor_id"`
	IsActive          bool          `json:"is_active"`
	CurrentCycleStart time.Time     `json:"current_cycle_start"`
	CurrentCycleEnd   time.Time     `json:"current_cycle_end"`
	NextResetTime     time.Time     `json:"next_reset_time"`
	Remaining         time.Duration `json:"remaining"`
	FormattedDuration string        `json:"formatted_duration"`
}

// FormatDuration formats a time.Duration into a human-friendly string like "2d 14h 32m" or "5h 12m".
func FormatDuration(d time.Duration) string {
	if d <= 0 {
		return "0m"
	}
	days := int(d.Hours()) / 24
	hours := int(d.Hours()) % 24
	minutes := int(d.Minutes()) % 60

	if days > 0 {
		return fmt.Sprintf("%dd %02dh %02dm", days, hours, minutes)
	}
	if hours > 0 {
		return fmt.Sprintf("%dh %02dm", hours, minutes)
	}
	return fmt.Sprintf("%dm", minutes)
}

// StatusAt calculates the active status and next reset times for a vendor at a given time UTC.
func StatusAt(id VendorID, now time.Time) VendorScheduleStatus {
	meta := GetMetadata(id)
	nowUTC := now.UTC()

	if meta.Schedule == ScheduleWeekend {
		return calculateWeekendStatus(id, nowUTC)
	}
	return calculateTuesdayStatus(id, nowUTC)
}

// calculateWeekendStatus computes the weekend vendor schedule (Golden, Golden's Assistant, & Luxury):
// Active: Saturday 00:00 UTC to Monday 12:00 UTC (60 hours).
// Inactive: Monday 12:00 UTC to Saturday 00:00 UTC.
func calculateWeekendStatus(id VendorID, nowUTC time.Time) VendorScheduleStatus {
	// Find Saturday 00:00 UTC of the current week cycle.
	// In Go: Sunday = 0, Monday = 1, Tuesday = 2, Wednesday = 3, Thursday = 4, Friday = 5, Saturday = 6
	weekday := nowUTC.Weekday()

	// Calculate offset to the most recent Saturday 00:00 UTC
	var daysSinceSaturday int
	switch weekday {
	case time.Saturday:
		daysSinceSaturday = 0
	case time.Sunday:
		daysSinceSaturday = 1
	case time.Monday:
		daysSinceSaturday = 2
	case time.Tuesday:
		daysSinceSaturday = 3
	case time.Wednesday:
		daysSinceSaturday = 4
	case time.Thursday:
		daysSinceSaturday = 5
	case time.Friday:
		daysSinceSaturday = 6
	}

	saturdayMidnight := time.Date(nowUTC.Year(), nowUTC.Month(), nowUTC.Day()-daysSinceSaturday, 0, 0, 0, 0, time.UTC)
	mondayNoon := saturdayMidnight.Add(2*24*time.Hour + 12*time.Hour) // Monday 12:00 UTC

	var isActive bool
	var cycleStart, cycleEnd, nextReset time.Time

	if !nowUTC.Before(saturdayMidnight) && nowUTC.Before(mondayNoon) {
		// Currently active!
		isActive = true
		cycleStart = saturdayMidnight
		cycleEnd = mondayNoon
		nextReset = mondayNoon
	} else {
		// After Monday 12:00 UTC through Friday 23:59:59 UTC
		isActive = false
		cycleStart = saturdayMidnight
		cycleEnd = mondayNoon
		nextReset = saturdayMidnight.Add(7 * 24 * time.Hour)
	}

	remaining := nextReset.Sub(nowUTC)
	if remaining < 0 {
		remaining = 0
	}

	return VendorScheduleStatus{
		VendorID:          id,
		IsActive:          isActive,
		CurrentCycleStart: cycleStart,
		CurrentCycleEnd:   cycleEnd,
		NextResetTime:     nextReset,
		Remaining:         remaining,
		FormattedDuration: FormatDuration(remaining),
	}
}

// calculateTuesdayStatus computes the Tuesday weekly rotation schedule (Filer Ool, Tel Var, Script Vendor):
// Rotates every Tuesday at 10:00 UTC. Always active (vendors are permanently present in-game).
func calculateTuesdayStatus(id VendorID, nowUTC time.Time) VendorScheduleStatus {
	weekday := nowUTC.Weekday()

	// Days since Tuesday
	var daysSinceTuesday int
	switch weekday {
	case time.Tuesday:
		daysSinceTuesday = 0
	case time.Wednesday:
		daysSinceTuesday = 1
	case time.Thursday:
		daysSinceTuesday = 2
	case time.Friday:
		daysSinceTuesday = 3
	case time.Saturday:
		daysSinceTuesday = 4
	case time.Sunday:
		daysSinceTuesday = 5
	case time.Monday:
		daysSinceTuesday = 6
	}

	tuesday10AM := time.Date(nowUTC.Year(), nowUTC.Month(), nowUTC.Day()-daysSinceTuesday, 10, 0, 0, 0, time.UTC)
	var cycleStart, cycleEnd, nextReset time.Time

	if !nowUTC.Before(tuesday10AM) {
		cycleStart = tuesday10AM
		cycleEnd = tuesday10AM.Add(7 * 24 * time.Hour)
		nextReset = cycleEnd
	} else {
		cycleStart = tuesday10AM.Add(-7 * 24 * time.Hour)
		cycleEnd = tuesday10AM
		nextReset = tuesday10AM
	}

	remaining := nextReset.Sub(nowUTC)
	if remaining < 0 {
		remaining = 0
	}

	return VendorScheduleStatus{
		VendorID:          id,
		IsActive:          true, // Permanently present in game
		CurrentCycleStart: cycleStart,
		CurrentCycleEnd:   cycleEnd,
		NextResetTime:     nextReset,
		Remaining:         remaining,
		FormattedDuration: FormatDuration(remaining),
	}
}
