//go:build windows

package protocol

import (
	"fmt"
	"path/filepath"

	"golang.org/x/sys/windows/registry"
)

func registerPlatform(exePath string) error {
	exePath = filepath.Clean(exePath)

	key, _, err := registry.CreateKey(registry.CURRENT_USER, `Software\Classes\`+Scheme, registry.ALL_ACCESS)
	if err != nil {
		return err
	}
	defer key.Close()

	if err := key.SetStringValue("", "URL:Mundus Protocol"); err != nil {
		return err
	}
	if err := key.SetStringValue("URL Protocol", ""); err != nil {
		return err
	}

	iconKey, _, err := registry.CreateKey(registry.CURRENT_USER, `Software\Classes\`+Scheme+`\DefaultIcon`, registry.ALL_ACCESS)
	if err != nil {
		return err
	}
	defer iconKey.Close()
	if err := iconKey.SetStringValue("", fmt.Sprintf("\"%s\",0", exePath)); err != nil {
		return err
	}

	cmdKey, _, err := registry.CreateKey(registry.CURRENT_USER, `Software\Classes\`+Scheme+`\shell\open\command`, registry.ALL_ACCESS)
	if err != nil {
		return err
	}
	defer cmdKey.Close()
	if err := cmdKey.SetStringValue("", fmt.Sprintf("\"%s\" \"%%1\"", exePath)); err != nil {
		return err
	}

	return nil
}

func unregisterPlatform() error {
	return deleteKeyRecursively(registry.CURRENT_USER, `Software\Classes\`+Scheme)
}

func deleteKeyRecursively(k registry.Key, path string) error {
	key, err := registry.OpenKey(k, path, registry.ALL_ACCESS)
	if err != nil {
		return nil // Key already deleted or doesn't exist
	}
	defer key.Close()

	names, err := key.ReadSubKeyNames(-1)
	if err != nil {
		return err
	}

	for _, name := range names {
		if err := deleteKeyRecursively(k, path+`\`+name); err != nil {
			return err
		}
	}

	return registry.DeleteKey(k, path)
}
