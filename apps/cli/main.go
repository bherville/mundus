package main

import (
	"os"

	"gitlab.com/bherville/mundus/apps/cli/internal/cli"
)

func main() {
	if err := cli.Execute(); err != nil {
		os.Exit(1)
	}
}
