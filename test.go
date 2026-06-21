package main

import (
	"fmt"
	"regexp"
)

func main() {
	data := `
MundusProfiler_SavedVars =
{
    ["LastLoadTimes"] = 
    {
        ["AwesomeGuildStore"] = 23,
        ["BanditsUserInterface"] = 450,
    },
}
`
	re := regexp.MustCompile(`\["([^"]+)"\]\s*=\s*(\d+)`)
	matches := re.FindAllStringSubmatch(data, -1)
	for _, match := range matches {
		if len(match) == 3 {
			fmt.Printf("Addon: %s, Time: %s\n", match[1], match[2])
		}
	}
}
