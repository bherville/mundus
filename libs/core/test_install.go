package main

import (
	"fmt"

	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/provider/esoui"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func main() {
	p := esoui.NewESOUIProvider()
	s, _ := store.NewLocalStore()
	cfg := store.Config{AddonPath: "/tmp/mundus_test_addons"}
	s.SaveConfig(cfg)
	s.SetActiveContext("test")
	m := manager.New(p, s)

	// install LibAddonMenu-2.0
	_, err := m.Install("7") // ID 7 is LibAddonMenu-2.0
	if err != nil {
		fmt.Println("Error:", err)
		return
	}

	addons, _ := m.ListInstalled()
	for _, a := range addons {
		fmt.Printf("Folder: %s, Name: %s, ManifestName: %s\n", a.InstalledPath, a.Metadata.Name, a.ManifestName)
	}
}
