import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AddonDetailsModal } from "./AddonDetailsModal";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { useSocialStore } from "../stores/socialStore";
import { domain } from "../../wailsjs/go/models";

// Mock App bindings
vi.mock("../../wailsjs/go/main/App", () => ({
  GetAddonDetails: vi.fn().mockResolvedValue({
    id: "test-addon",
    name: "Test Addon",
    description: "Test description",
    changelog: "Test changelog",
  }),
  GetAddonShareLinks: vi.fn().mockResolvedValue({ web: "https://example.com" }),
  SetAddonTags: vi.fn().mockResolvedValue({
    addon_folder: "TestAddon",
    tags: ["essential"],
    source_tags: ["category:combat"],
    affected_profiles: [],
    synced_profiles: [],
  }),
}));

describe("AddonDetailsModal", () => {
  const mockSetActiveAddonDetails = vi.fn();
  const mockOpenUninstallModal = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    act(() => {
      useAddonStore.setState({
        activeAddonDetails: null,
        setActiveAddonDetails: mockSetActiveAddonDetails,
        openUninstallModal: mockOpenUninstallModal,
        installed: [],
        updates: [],
        isInstalling: {},
        uninstallModal: {
          isOpen: false,
          addon: null,
          folderName: undefined,
          orphanCandidates: [],
          isLoadingCandidates: false,
        },
        depModal: {
          isOpen: false,
          dependencies: [],
          urlOrId: "",
          addonName: "",
          isUrlInstall: false,
          hasParentAddon: false,
        },
      });
      useSocialStore.setState({
        shareModalTarget: null,
      });
    });
  });

  it("does not render when activeAddonDetails is null", () => {
    const { container } = render(<AddonDetailsModal />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders drawer when activeAddonDetails is set", () => {
    act(() => {
      useAddonStore.setState({
        activeAddonDetails: domain.AddonMetadata.createFrom({
          id: "test-addon",
          name: "Test Addon",
          version: "1.0.0",
        }),
      });
    });

    render(<AddonDetailsModal />);
    expect(screen.getByText("Test Addon")).toBeInTheDocument();
  });

  it("calls openUninstallModal when uninstall button is clicked", () => {
    const addon = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "test-addon",
        name: "Test Addon",
        version: "1.0.0",
      }),
      installed_path: "/AddOns/TestAddon",
      status: "installed",
    });

    act(() => {
      useAddonStore.setState({
        activeAddonDetails: addon,
        installed: [addon],
      });
    });

    render(<AddonDetailsModal />);

    const uninstallBtn = screen.getByRole("button", { name: /Uninstall/i });
    fireEvent.click(uninstallBtn);

    expect(mockOpenUninstallModal).toHaveBeenCalled();
  });

  it("does not close on Escape if uninstallModal is open", () => {
    act(() => {
      useAddonStore.setState({
        activeAddonDetails: domain.AddonMetadata.createFrom({
          id: "test-addon",
          name: "Test Addon",
        }),
        uninstallModal: {
          isOpen: true,
          addon: domain.AddonMetadata.createFrom({ id: "test-addon" }),
          folderName: "TestAddon",
          orphanCandidates: [],
          isLoadingCandidates: false,
        },
      });
    });

    render(<AddonDetailsModal />);

    fireEvent.keyDown(window, { key: "Escape" });
    // Should NOT call setActiveAddonDetails because child modal is open
    expect(mockSetActiveAddonDetails).not.toHaveBeenCalled();
  });

  it("displays read-only source tags and persists user tag additions", async () => {
    const mockSetAddonTags = vi.fn().mockResolvedValue({
      addon_folder: "TestAddon",
      tags: ["essential"],
      source_tags: ["category:combat"],
      affected_profiles: [],
      synced_profiles: [],
    });

    const addon = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "test-addon",
        name: "Test Addon",
        category: "Combat",
        version: "1.0.0",
      }),
      installed_path: "/AddOns/TestAddon",
      status: "installed",
      tags: [],
      source_tags: ["category:combat"],
    });

    act(() => {
      useProfileStore.setState({ profiles: [] });
      useAddonStore.setState({
        activeAddonDetails: addon,
        installed: [addon],
        setAddonTags: mockSetAddonTags,
      });
    });

    render(<AddonDetailsModal />);

    expect(screen.getByText("combat")).toBeInTheDocument();
    const input = screen.getByPlaceholderText(/Add custom tag/i);
    fireEvent.change(input, { target: { value: "essential" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(mockSetAddonTags).toHaveBeenCalledWith(
        "TestAddon",
        ["essential"],
        false,
      );
    });
  });

  it("renders clickable Required By chips that open the dependent addon details", () => {
    const libAddon = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "lib-test",
        name: "LibTest",
        version: "1.0.0",
      }),
      installed_path: "/AddOns/LibTest",
      status: "installed",
    });

    const dependentAddon = domain.Addon.createFrom({
      metadata: domain.AddonMetadata.createFrom({
        id: "dependent-addon",
        name: "Dependent Addon",
        version: "2.3.0",
      }),
      installed_path: "/AddOns/DependentAddon",
      status: "installed",
      is_enabled: true,
    });

    act(() => {
      useAddonStore.setState({
        activeAddonDetails: libAddon,
        installed: [libAddon, dependentAddon],
        dependencyGraph: domain.DependencyGraph.createFrom({
          nodes: {
            LibTest: {
              addon_dir: "LibTest",
              dependency_dirs: [],
              dependent_dirs: ["DependentAddon"],
            },
          },
        }),
      });
    });

    render(<AddonDetailsModal />);

    fireEvent.click(screen.getByRole("button", { name: /Required By/i }));
    const depBtn = screen.getByRole("button", {
      name: "View details for Dependent Addon",
    });
    fireEvent.click(depBtn);

    expect(mockSetActiveAddonDetails).toHaveBeenCalledWith(dependentAddon);
  });
});
