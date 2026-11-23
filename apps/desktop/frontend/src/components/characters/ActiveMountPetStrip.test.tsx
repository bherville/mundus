import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { ActiveMountPetStrip } from "./ActiveMountPetStrip";
import { useSettingsStore } from "../../stores/settingsStore";
import "../../i18n/config";

const baseCharacter: any = {
  key: "char:NA Megaserver-Valmorian",
  name: "Valmorian",
  data_level: "full",
  active_mount: {
    category: "mount",
    id: 1234,
    name: "Senche-Raht",
    icon: "/esoui/art/icons/mount_senche_raht.dds",
    icon_url: "https://eso-hub.com/storage/icons/mount_senche_raht.png",
  },
  active_non_combat_pet: {
    category: "non_combat_pet",
    id: 5678,
    name: "Bantam Guar",
    icon: "/esoui/art/icons/pet_bantam_guar.dds",
    icon_url: "https://eso-hub.com/storage/icons/pet_bantam_guar.png",
  },
};

describe("ActiveMountPetStrip", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: {
        load_remote_media: true,
      } as any,
    });
  });

  it("renders active mount and non-combat pet with remote icons when remote_media is enabled", () => {
    const onToggleHidden = vi.fn();
    render(
      <ActiveMountPetStrip
        character={baseCharacter}
        hidden={false}
        onToggleHidden={onToggleHidden}
      />,
    );

    expect(screen.getByText("Senche-Raht")).toBeInTheDocument();
    expect(screen.getByText("Bantam Guar")).toBeInTheDocument();

    const mountImg = screen.getByAltText("Senche-Raht");
    expect(mountImg).toHaveAttribute(
      "src",
      "https://eso-hub.com/storage/icons/mount_senche_raht.png",
    );
    const petImg = screen.getByAltText("Bantam Guar");
    expect(petImg).toHaveAttribute(
      "src",
      "https://eso-hub.com/storage/icons/pet_bantam_guar.png",
    );

    fireEvent.click(screen.getByRole("button", { name: /Hide/i }));
    expect(onToggleHidden).toHaveBeenCalledTimes(1);
  });

  it("suppresses external icon URLs when remote_media is disabled", () => {
    useSettingsStore.setState({
      config: {
        load_remote_media: false,
      } as any,
    });

    render(
      <ActiveMountPetStrip
        character={baseCharacter}
        hidden={false}
        onToggleHidden={vi.fn()}
      />,
    );

    expect(screen.getByText("Senche-Raht")).toBeInTheDocument();
    expect(screen.getByText("Bantam Guar")).toBeInTheDocument();
    expect(screen.queryByAltText("Senche-Raht")).not.toBeInTheDocument();
    expect(screen.queryByAltText("Bantam Guar")).not.toBeInTheDocument();
  });

  it("falls back cleanly on image error and resets error state when switching characters", () => {
    const { rerender } = render(
      <ActiveMountPetStrip
        character={baseCharacter}
        hidden={false}
        onToggleHidden={vi.fn()}
      />,
    );

    const mountImg = screen.getByAltText("Senche-Raht");
    fireEvent.error(mountImg);
    expect(screen.queryByAltText("Senche-Raht")).not.toBeInTheDocument();
    // Pet image remains rendered
    expect(screen.getByAltText("Bantam Guar")).toBeInTheDocument();

    const otherChar = {
      ...baseCharacter,
      key: "char:NA Megaserver-Lyra",
      name: "Lyra",
      active_mount: {
        category: "mount",
        id: 2222,
        name: "White Mane Horse",
        icon_url: "https://eso-hub.com/storage/icons/mount_horse_white.png",
      },
    };
    rerender(
      <ActiveMountPetStrip
        character={otherChar}
        hidden={false}
        onToggleHidden={vi.fn()}
      />,
    );

    expect(screen.getByAltText("White Mane Horse")).toBeInTheDocument();
  });

  it("distinguishes None active on full scan from Not scanned on basic/scope-only characters", () => {
    const emptyFullChar = {
      key: "char:NA-EmptyFull",
      name: "EmptyFull",
      data_level: "full",
    };

    const { rerender } = render(
      <ActiveMountPetStrip
        character={emptyFullChar as any}
        hidden={false}
        onToggleHidden={vi.fn()}
      />,
    );

    expect(screen.getAllByText("None active")).toHaveLength(2);

    rerender(
      <ActiveMountPetStrip
        character={{ ...emptyFullChar, data_level: "names_only" } as any}
        hidden={false}
        onToggleHidden={vi.fn()}
      />,
    );

    expect(screen.getAllByText("Not scanned")).toHaveLength(2);
  });

  it("renders collapsed restore pill when hidden and invokes onToggleHidden on click", () => {
    const onToggleHidden = vi.fn();
    render(
      <ActiveMountPetStrip
        character={baseCharacter}
        hidden={true}
        onToggleHidden={onToggleHidden}
      />,
    );

    expect(screen.queryByText("Senche-Raht")).not.toBeInTheDocument();
    const showBtn = screen.getByRole("button", {
      name: /Show Active Mount & Pet/i,
    });
    fireEvent.click(showBtn);
    expect(onToggleHidden).toHaveBeenCalledTimes(1);
  });
});
