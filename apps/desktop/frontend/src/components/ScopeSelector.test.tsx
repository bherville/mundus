import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ScopeSelector } from "./ScopeSelector";
import { useAddonStore } from "../stores/addonStore";
import { domain } from "../../wailsjs/go/models";

describe("ScopeSelector", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAddonStore.setState({
      activeScope: "global",
      syncCharacters: true,
      scopes: null,
      setActiveScope: vi.fn((scope: string) => {
        useAddonStore.setState({ activeScope: scope });
        return Promise.resolve();
      }),
      setSyncCharacters: vi.fn((sync: boolean) => {
        useAddonStore.setState({ syncCharacters: sync });
      }),
      setScopeHidden: vi.fn().mockResolvedValue(undefined),
    });
  });

  it("renders global scope by default", () => {
    render(<ScopeSelector />);
    expect(screen.getByText("All Characters (Global)")).toBeInTheDocument();
  });

  it("displays discovered accounts and characters in dropdown when opened", () => {
    const mockScopes = domain.AddonScopes.createFrom({
      default_enabled: true,
      accounts: [
        {
          key: "account:@AccountOne",
          name: "@AccountOne",
          characters: [],
        },
      ],
      characters: [
        {
          key: "char:NA Megaserver-Dragonknight",
          server: "NA Megaserver",
          name: "Dragonknight",
          account_name: "@AccountOne",
        },
      ],
    });

    useAddonStore.setState({ scopes: mockScopes });

    render(<ScopeSelector />);
    const toggleButton = screen.getByTitle("Select Character, Account, or Profile");
    fireEvent.click(toggleButton);

    expect(screen.getByText("@AccountOne")).toBeInTheDocument();
    expect(screen.getByText("Dragonknight")).toBeInTheDocument();
    expect(screen.getByText(/NA Megaserver/)).toBeInTheDocument();
  });

  it("calls setActiveScope when an account is selected", () => {
    const mockScopes = domain.AddonScopes.createFrom({
      default_enabled: true,
      accounts: [
        {
          key: "account:@AccountOne",
          name: "@AccountOne",
          characters: [],
        },
      ],
      characters: [],
    });

    useAddonStore.setState({ scopes: mockScopes });

    render(<ScopeSelector />);
    fireEvent.click(screen.getByTitle("Select Character, Account, or Profile"));

    const accountOption = screen.getByText("@AccountOne");
    fireEvent.click(accountOption);

    expect(useAddonStore.getState().setActiveScope).toHaveBeenCalledWith(
      "account:@AccountOne",
    );
  });

  it("shows fallback message when no accounts or characters are discovered", () => {
    useAddonStore.setState({
      scopes: domain.AddonScopes.createFrom({
        default_enabled: true,
        accounts: [],
        characters: [],
      }),
    });

    render(<ScopeSelector />);
    fireEvent.click(screen.getByTitle("Select Character, Account, or Profile"));

    expect(
      screen.getByText("Log into ESO or add custom accounts."),
    ).toBeInTheDocument();
  });

  it("filters out hidden accounts and hidden characters from dropdown", () => {
    const mockScopes = domain.AddonScopes.createFrom({
      default_enabled: true,
      accounts: [
        {
          key: "account:@VisibleAcc",
          name: "@VisibleAcc",
          is_hidden: false,
          characters: [],
        },
        {
          key: "account:@HiddenAcc",
          name: "@HiddenAcc",
          is_hidden: true,
          characters: [],
        },
      ],
      characters: [
        {
          key: "char:NA-VisibleChar",
          server: "NA",
          name: "VisibleChar",
          account_name: "@VisibleAcc",
          is_hidden: false,
        },
        {
          key: "char:NA-HiddenChar",
          server: "NA",
          name: "HiddenChar",
          account_name: "@VisibleAcc",
          is_hidden: true,
        },
      ],
    });

    useAddonStore.setState({ scopes: mockScopes });

    render(<ScopeSelector />);
    fireEvent.click(screen.getByTitle("Select Character, Account, or Profile"));

    expect(screen.getByText("@VisibleAcc")).toBeInTheDocument();
    expect(screen.queryByText("@HiddenAcc")).not.toBeInTheDocument();
    expect(screen.getByText("VisibleChar")).toBeInTheDocument();
    expect(screen.queryByText("HiddenChar")).not.toBeInTheDocument();
  });

  it("opens AccountManagerModal when clicking Manage Accounts button", () => {
    render(<ScopeSelector />);
    fireEvent.click(screen.getByTitle("Select Character, Account, or Profile"));

    const manageBtn = screen.getByRole("button", {
      name: /manage accounts/i,
    });
    expect(manageBtn).toBeInTheDocument();

    fireEvent.click(manageBtn);

    // Modal should now be open
    expect(
      screen.getByText("Manage ESO Accounts & Characters"),
    ).toBeInTheDocument();
  });

  it("opens CopyScopeModal when clicking Copy Settings button in dropdown", () => {
    render(<ScopeSelector />);
    fireEvent.click(screen.getByTitle("Select Character, Account, or Profile"));

    const copyBtn = screen.getByRole("button", {
      name: /copy settings/i,
    });
    expect(copyBtn).toBeInTheDocument();

    fireEvent.click(copyBtn);

    // CopyScopeModal should now be open
    expect(screen.getByText("Copy Addon Configuration")).toBeInTheDocument();
  });

  it("opens SaveProfileModal when clicking Save Current as Profile button in dropdown", () => {
    render(<ScopeSelector />);
    fireEvent.click(screen.getByTitle("Select Character, Account, or Profile"));

    const saveBtn = screen.getByRole("button", {
      name: /save current as profile/i,
    });
    expect(saveBtn).toBeInTheDocument();

    fireEvent.click(saveBtn);

    expect(screen.getByText("Save as Addon Profile")).toBeInTheDocument();
  });

  it("calls setScopeHidden when clicking quick-hide icon on a character in dropdown", () => {
    const mockScopes = domain.AddonScopes.createFrom({
      default_enabled: true,
      accounts: [],
      characters: [
        {
          key: "char:NA Megaserver-OldChar",
          server: "NA Megaserver",
          name: "OldChar",
          account_name: "@Acc",
          is_hidden: false,
        },
      ],
    });
    useAddonStore.setState({ scopes: mockScopes });

    render(<ScopeSelector />);
    fireEvent.click(screen.getByTitle("Select Character, Account, or Profile"));

    const hideBtn = screen.getByRole("button", { name: "Hide OldChar" });
    fireEvent.click(hideBtn);

    expect(useAddonStore.getState().setScopeHidden).toHaveBeenCalledWith(
      "char:NA Megaserver-OldChar",
      true,
    );
  });
});
