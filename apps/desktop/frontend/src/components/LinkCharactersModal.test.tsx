import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LinkCharactersModal } from "./LinkCharactersModal";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { domain, profile } from "../../wailsjs/go/models";

vi.mock("react-hot-toast", () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("./help/HelpButton", () => ({
  HelpButton: () => <span data-testid="help-btn" />,
}));

describe("LinkCharactersModal", () => {
  const mockSetProfileLinkedCharacters = vi.fn().mockResolvedValue(undefined);

  const mockScopes = domain.AddonScopes.createFrom({
    accounts: [
      domain.AccountScope.createFrom({
        key: "account:@Account1",
        name: "@Account1",
        is_hidden: false,
        characters: [
          domain.CharacterScope.createFrom({
            key: "char:NA Megaserver-CharOne",
            name: "CharOne",
            server: "NA Megaserver",
            account_name: "@Account1",
            is_hidden: false,
          }),
          domain.CharacterScope.createFrom({
            key: "char:NA Megaserver-CharTwo",
            name: "CharTwo",
            server: "NA Megaserver",
            account_name: "@Account1",
            is_hidden: false,
          }),
        ],
      }),
    ],
  });

  const targetProfile = new profile.Profile({
    id: "prof-tank",
    name: "Tank Profile",
    created_at: new Date().toISOString(),
    linked_characters: ["char:NA Megaserver-CharOne"],
  });

  beforeEach(() => {
    vi.resetAllMocks();
    useAddonStore.setState({
      scopes: mockScopes,
    });
    useProfileStore.setState({
      profiles: [targetProfile],
      profileLinks: {
        // Test case-insensitivity: lowercase key in store
        "char:na megaserver-charone": "prof-tank",
      },
      setProfileLinkedCharacters: mockSetProfileLinkedCharacters,
    });
  });

  it("checks previously linked characters even with different case in profileLinks", () => {
    render(
      <LinkCharactersModal
        isOpen={true}
        onClose={vi.fn()}
        targetProfile={targetProfile}
      />,
    );

    expect(screen.getByText('Link Characters to "Tank Profile"')).toBeInTheDocument();
    
    // CharOne should be checked because of case-insensitive link matching
    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(false);
  });

  it("selects and deselects all characters in an account", () => {
    render(
      <LinkCharactersModal
        isOpen={true}
        onClose={vi.fn()}
        targetProfile={targetProfile}
      />,
    );

    const selectAllBtn = screen.getByText("Select All");
    fireEvent.click(selectAllBtn);

    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(true);

    const deselectBtn = screen.getByText("Deselect All");
    fireEvent.click(deselectBtn);

    expect(checkboxes[0].checked).toBe(false);
    expect(checkboxes[1].checked).toBe(false);
  });

  it("saves selected links and closes modal", async () => {
    const onClose = vi.fn();
    render(
      <LinkCharactersModal
        isOpen={true}
        onClose={onClose}
        targetProfile={targetProfile}
      />,
    );

    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[1]); // Select CharTwo as well

    const saveBtn = screen.getByText("Save Links");
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockSetProfileLinkedCharacters).toHaveBeenCalledWith(
        "prof-tank",
        expect.arrayContaining(["char:NA Megaserver-CharOne", "char:NA Megaserver-CharTwo"]),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });
});
