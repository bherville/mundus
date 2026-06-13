package main

import (
	"os"

	"github.com/mundus-app/mundus/apps/cli/internal/cli"
)

func main() {
	if err := cli.Execute(); err != nil {
		os.Exit(1)
	}
}
