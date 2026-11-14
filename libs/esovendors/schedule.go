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

// calculateWeekendStatus computes the weekend vendor schedule (Golden & Luxury):
// Active: Friday 00:00 UTC to Monday 12:00 UTC (84 hours).
// Inactive: Monday 12:00 UTC to Friday 00:00 UTC.
func calculateWeekendStatus(id VendorID, nowUTC time.Time) VendorScheduleStatus {
	// Find Friday 00:00 UTC of the current week cycle.
	// In Go: Sunday = 0, Monday = 1, Tuesday = 2, Wednesday = 3, Thursday = 4, Friday = 5, Saturday = 6
	weekday := nowUTC.Weekday()

	// Calculate offset to the most recent Friday 00:00 UTC
	var daysSinceFriday int
	switch weekday {
	case time.Friday:
		daysSinceFriday = 0
	case time.Saturday:
		daysSinceFriday = 1
	case time.Sunday:
		daysSinceFriday = 2
	case time.Monday:
		daysSinceFriday = 3
	case time.Tuesday:
		daysSinceFriday = 4
	case time.Wednesday:
		daysSinceFriday = 5
	case time.Thursday:
		daysSinceFriday = 6
	}

	fridayMidnight := time.Date(nowUTC.Year(), nowUTC.Month(), nowUTC.Day()-daysSinceFriday, 0, 0, 0, 0, time.UTC)
	mondayNoon := fridayMidnight.Add(3*24*time.Hour + 12*time.Hour) // Monday 12:00 UTC

	var isActive bool
	var cycleStart, cycleEnd, nextReset time.Time

	if !nowUTC.Before(fridayMidnight) && nowUTC.Before(mondayNoon) {
		// Currently active!
		isActive = true
		cycleStart = fridayMidnight
		cycleEnd = mondayNoon
		nextReset = mondayNoon
	} else if nowUTC.Before(fridayMidnight) {
		// Prior to Friday in the current week window
		isActive = false
		cycleStart = fridayMidnight.Add(-7 * 24 * time.Hour)
		cycleEnd = fridayMidnight.Add(-7*24*time.Hour + 3*24*time.Hour + 12*time.Hour)
		nextReset = fridayMidnight
	} else {
		// After Monday noon
		isActive = false
		cycleStart = fridayMidnight
		cycleEnd = mondayNoon
		nextReset = fridayMidnight.Add(7 * 24 * time.Hour)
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
