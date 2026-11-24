import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { ActiveCharacterBadges } from "./ActiveCharacterBadges";
import { useSettingsStore } from "../../stores/settingsStore";
import "../../i18n/config";

const fullActiveCharacter: any = {
  key: "char:NA Megaserver-Kishira",
  name: "Kishira Rostavir",
  data_level: "full",
  companions: {
    active_id: 5,
    active_slug: "ember",
    active_name: "Ember",
    scanned: true,
    roster: [
      {
        def_id: 5,
        slug: "ember",
        name: "Ember",
        unlocked: true,
        is_active: true,
        level: 20,
      },
    ],
  },
  active_mount: {
    category: "mount",
    id: 1234,
    name: "Potentate Halcyon Senche",
    icon: "/esoui/art/icons/mount_halcyon_senche.dds",
    icon_url: "https://eso-hub.com/storage/icons/mount_halcyon_senche.png",
  },
  active_non_combat_pet: {
    category: "non_combat_pet",
    id: 5678,
    name: "Mirrormoor Mudcrab",
    icon: "/esoui/art/icons/pet_mirrormoor_mudcrab.dds",
    icon_url: "https://eso-hub.com/storage/icons/pet_mirrormoor_mudcrab.png",
  },
};

describe("ActiveCharacterBadges", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: {
        load_remote_media: true,
      } as any,
    });
  });

  it("renders unified hero badges for active companion, mount, and non-combat pet", () => {
    const onSelectCompanion = vi.fn();
    const onToggleHiddenMountPet = vi.fn();

    render(
      <ActiveCharacterBadges
        character={fullActiveCharacter}
        variant="hero"
        onSelectCompanion={onSelectCompanion}
        hiddenMountPet={false}
        onToggleHiddenMountPet={onToggleHiddenMountPet}
      />,
    );

    expect(screen.getByText("Active Companion")).toBeInTheDocument();
    expect(screen.getByText("Ember")).toBeInTheDocument();
    expect(screen.getByText("Lv 20")).toBeInTheDocument();
    expect(screen.getByText("Active Mount")).toBeInTheDocument();
    expect(screen.getByText("Potentate Halcyon Senche")).toBeInTheDocument();
    expect(screen.getByText("Non-Combat Pet")).toBeInTheDocument();
    expect(screen.getByText("Mirrormoor Mudcrab")).toBeInTheDocument();

    const companionImg = screen.getByAltText("Ember");
    expect(companionImg.getAttribute("src")).toBeTruthy();

    const mountImg = screen.getByAltText("Potentate Halcyon Senche");
    expect(mountImg).toHaveAttribute(
      "src",
      "https://eso-hub.com/storage/icons/mount_halcyon_senche.png",
    );

    const petImg = screen.getByAltText("Mirrormoor Mudcrab");
    expect(petImg).toHaveAttribute(
      "src",
      "https://eso-hub.com/storage/icons/pet_mirrormoor_mudcrab.png",
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Active Companion: Ember/i }),
    );
    expect(onSelectCompanion).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /^Hide$/i }));
    expect(onToggleHiddenMountPet).toHaveBeenCalledTimes(1);
  });

  it("renders only active items with no empty placeholders", () => {
    const emptyChar: any = {
      key: "char:NA-Empty",
      name: "EmptyChar",
      data_level: "full",
    };

    const { container, rerender } = render(
      <ActiveCharacterBadges character={emptyChar} variant="hero" />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <ActiveCharacterBadges
        character={{
          ...emptyChar,
          data_level: "names_only",
          active_mount: {
            category: "mount",
            id: 42,
            name: "Sorrel Horse",
          },
        }}
        variant="hero"
      />,
    );

    expect(screen.getByText("Sorrel Horse")).toBeInTheDocument();
    expect(screen.queryByText("None active")).not.toBeInTheDocument();
    expect(screen.queryByText("Not scanned")).not.toBeInTheDocument();
    expect(screen.queryByText("Active Companion")).not.toBeInTheDocument();
    expect(screen.queryByText("Non-Combat Pet")).not.toBeInTheDocument();
  });

  it("suppresses remote mount/pet icon URLs when remote_media is disabled while preserving bundled companion busts", () => {
    useSettingsStore.setState({
      config: {
        load_remote_media: false,
      } as any,
    });

    render(
      <ActiveCharacterBadges character={fullActiveCharacter} variant="hero" />,
    );

    expect(screen.getByText("Ember")).toBeInTheDocument();
    expect(screen.getByText("Potentate Halcyon Senche")).toBeInTheDocument();
    expect(screen.getByText("Mirrormoor Mudcrab")).toBeInTheDocument();

    // Bundled local companion bust loads offline
    expect(screen.getByAltText("Ember")).toBeInTheDocument();
    // Remote mount/pet thumbnails are suppressed
    expect(
      screen.queryByAltText("Potentate Halcyon Senche"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByAltText("Mirrormoor Mudcrab"),
    ).not.toBeInTheDocument();
  });

  it("falls back cleanly on image error and resets error state when switching characters", () => {
    const { rerender } = render(
      <ActiveCharacterBadges character={fullActiveCharacter} variant="hero" />,
    );

    const mountImg = screen.getByAltText("Potentate Halcyon Senche");
    fireEvent.error(mountImg);
    expect(
      screen.queryByAltText("Potentate Halcyon Senche"),
    ).not.toBeInTheDocument();
    expect(screen.getByAltText("Mirrormoor Mudcrab")).toBeInTheDocument();

    const otherChar = {
      ...fullActiveCharacter,
      key: "char:NA Megaserver-Lyra",
      name: "Lyra",
      active_mount: {
        category: "mount",
        id: 2222,
        name: "White Mane Horse",
        icon_url: "https://eso-hub.com/storage/icons/mount_horse_white.png",
      },
    };

    rerender(<ActiveCharacterBadges character={otherChar} variant="hero" />);
    expect(screen.getByAltText("White Mane Horse")).toBeInTheDocument();
  });

  it("hides mount and pet badges when hiddenMountPet is true while keeping active companion visible", () => {
    const onToggleHiddenMountPet = vi.fn();

    render(
      <ActiveCharacterBadges
        character={fullActiveCharacter}
        variant="hero"
        hiddenMountPet={true}
        onToggleHiddenMountPet={onToggleHiddenMountPet}
      />,
    );

    expect(screen.getByText("Ember")).toBeInTheDocument();
    expect(
      screen.queryByText("Potentate Halcyon Senche"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Mirrormoor Mudcrab")).not.toBeInTheDocument();

    const showBtn = screen.getByRole("button", {
      name: /Show Active Mount & Pet/i,
    });
    fireEvent.click(showBtn);
    expect(onToggleHiddenMountPet).toHaveBeenCalledTimes(1);
  });

  it("renders compact roster badges with type icons, names, and full tooltips", () => {
    const { rerender } = render(
      <ActiveCharacterBadges character={fullActiveCharacter} variant="compact" />,
    );

    expect(screen.getByText("Ember")).toBeInTheDocument();
    expect(screen.getByText("Potentate Halcyon Senche")).toBeInTheDocument();
    expect(screen.getByText("Mirrormoor Mudcrab")).toBeInTheDocument();

    expect(screen.getByTitle("Active companion: Ember")).toBeInTheDocument();
    expect(
      screen.getByTitle("Active mount: Potentate Halcyon Senche"),
    ).toBeInTheDocument();
    expect(
      screen.getByTitle("Active non-combat pet: Mirrormoor Mudcrab"),
    ).toBeInTheDocument();

    rerender(
      <ActiveCharacterBadges
        character={fullActiveCharacter}
        variant="compact"
        hiddenMountPet={true}
      />,
    );
    expect(screen.getByText("Ember")).toBeInTheDocument();
    expect(
      screen.queryByText("Potentate Halcyon Senche"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Mirrormoor Mudcrab")).not.toBeInTheDocument();
  });
});
