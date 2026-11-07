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
    const toggleButton = screen.getByTitle("Select Addon Scope");
    fireEvent.click(toggleButton);

    expect(screen.getByText("@AccountOne")).toBeInTheDocument();
    expect(screen.getByText("Dragonknight")).toBeInTheDocument();
    expect(screen.getByText(/NA Megaserver/)).toBeInTheDocument();
    expect(screen.getByText("Sync to existing characters")).toBeInTheDocument();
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
    fireEvent.click(screen.getByTitle("Select Addon Scope"));

    const accountOption = screen.getByText("@AccountOne");
    fireEvent.click(accountOption);

    expect(useAddonStore.getState().setActiveScope).toHaveBeenCalledWith(
      "account:@AccountOne",
    );
  });

  it("calls setSyncCharacters when toggle checkbox is clicked", () => {
    render(<ScopeSelector />);
    fireEvent.click(screen.getByTitle("Select Addon Scope"));

    const syncCheckbox = screen.getByRole("checkbox");
    expect(syncCheckbox).toBeChecked();

    fireEvent.click(syncCheckbox);
    expect(useAddonStore.getState().setSyncCharacters).toHaveBeenCalledWith(
      false,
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
    fireEvent.click(screen.getByTitle("Select Addon Scope"));

    expect(
      screen.getByText("Log into ESO to discover accounts & characters."),
    ).toBeInTheDocument();
  });
});
