import { describe, it, expect, vi, beforeEach } from "vitest";
import { useProfileStore } from "./profileStore";
import {
  ListProfiles,
  QueueSaveProfile,
  QueueSaveProfileWithScope,
  QueueApplyProfile,
  QueueApplyProfileWithScope,
  QueueDeleteProfile,
  GetProfileLinks,
  GetEffectiveProfileLinks,
  LinkCharacterToProfile,
  UnlinkCharacter,
  SetProfileLinkedCharacters,
  SetProfileAutoLinkTags,
  SetProfileAddonTagRules,
  SyncProfileToLinkedCharacters,
  DuplicateProfile,
  RenameProfile,
  CreateSubProfile,
  ResetProfileAddonOverride,
} from "../../wailsjs/go/main/App";
import { profile } from "../../wailsjs/go/models";

vi.mock("../../wailsjs/go/main/App", () => ({
  ListProfiles: vi.fn(),
  QueueSaveProfile: vi.fn(),
  QueueSaveProfileWithScope: vi.fn(),
  QueueApplyProfile: vi.fn(),
  QueueApplyProfileWithScope: vi.fn(),
  QueueDeleteProfile: vi.fn(),
  GetProfileLinks: vi.fn().mockResolvedValue({}),
  GetEffectiveProfileLinks: vi.fn().mockResolvedValue({}),
  LinkCharacterToProfile: vi.fn().mockResolvedValue(undefined),
  UnlinkCharacter: vi.fn().mockResolvedValue(undefined),
  SetProfileLinkedCharacters: vi.fn().mockResolvedValue(undefined),
  SetProfileAutoLinkTags: vi.fn().mockResolvedValue({}),
  SetProfileAddonTagRules: vi.fn().mockResolvedValue({}),
  SyncProfileToLinkedCharacters: vi.fn().mockResolvedValue(undefined),
  DuplicateProfile: vi.fn().mockResolvedValue({}),
  RenameProfile: vi.fn().mockResolvedValue(undefined),
  CreateSubProfile: vi.fn().mockResolvedValue({}),
  ResetProfileAddonOverride: vi.fn().mockResolvedValue(undefined),
}));

describe("profileStore", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(GetProfileLinks).mockResolvedValue({});
    vi.mocked(GetEffectiveProfileLinks).mockResolvedValue({});
    useProfileStore.setState({
      profiles: [],
      profileLinks: {},
      effectiveLinks: {},
      loading: false,
      error: null,
    });
  });

  it("fetchProfiles updates state on success", async () => {
    const mockProfiles = [
      new profile.Profile({
        id: "1",
        name: "Profile 1",
        created_at: new Date().toISOString(),
      }),
    ];
    vi.mocked(ListProfiles).mockResolvedValueOnce(mockProfiles);

    const store = useProfileStore.getState();
    await store.fetchProfiles();

    const newState = useProfileStore.getState();
    expect(newState.loading).toBe(false);
    expect(newState.profiles).toEqual(mockProfiles);
    expect(newState.error).toBeNull();
  });

  it("fetchProfiles updates state on error", async () => {
    vi.mocked(ListProfiles).mockRejectedValueOnce(new Error("Fetch failed"));

    const store = useProfileStore.getState();
    await store.fetchProfiles();

    const newState = useProfileStore.getState();
    expect(newState.loading).toBe(false);
    expect(newState.profiles).toEqual([]);
    expect(newState.error).toBe("Fetch failed");
  });

  it("saveProfile calls QueueSaveProfile when scope is not provided", async () => {
    vi.mocked(QueueSaveProfile).mockResolvedValueOnce(undefined);

    const store = useProfileStore.getState();
    await store.saveProfile("New Profile");

    expect(QueueSaveProfile).toHaveBeenCalledWith("New Profile");
  });

  it("saveProfile calls QueueSaveProfileWithScope when scope is provided", async () => {
    vi.mocked(QueueSaveProfileWithScope).mockResolvedValueOnce(undefined);

    const store = useProfileStore.getState();
    await store.saveProfile("Scoped Profile", "@Account");

    expect(QueueSaveProfileWithScope).toHaveBeenCalledWith(
      "Scoped Profile",
      "@Account",
    );
  });

  it("applyProfile calls QueueApplyProfile when targetScope is undefined", async () => {
    vi.mocked(QueueApplyProfile).mockResolvedValueOnce(undefined);

    const store = useProfileStore.getState();
    await store.applyProfile("1");

    expect(QueueApplyProfile).toHaveBeenCalledWith("1");
  });

  it("applyProfile calls QueueApplyProfileWithScope when targetScope is provided", async () => {
    vi.mocked(QueueApplyProfileWithScope).mockResolvedValueOnce(undefined);

    const store = useProfileStore.getState();
    await store.applyProfile("1", "@Account", false);

    expect(QueueApplyProfileWithScope).toHaveBeenCalledWith(
      "1",
      "@Account",
      false,
    );
  });

  it("deleteProfile calls QueueDeleteProfile", async () => {
    vi.mocked(QueueDeleteProfile).mockResolvedValueOnce(undefined);

    const store = useProfileStore.getState();
    await store.deleteProfile("1");

    expect(QueueDeleteProfile).toHaveBeenCalledWith("1");
  });

  it("linkCharacter calls LinkCharacterToProfile and refreshes profiles", async () => {
    vi.mocked(LinkCharacterToProfile).mockResolvedValueOnce(undefined);
    vi.mocked(ListProfiles).mockResolvedValueOnce([]);
    vi.mocked(GetProfileLinks).mockResolvedValueOnce({ "char:1": "prof-1" });

    const store = useProfileStore.getState();
    await store.linkCharacter("char:1", "prof-1");

    expect(LinkCharacterToProfile).toHaveBeenCalledWith("char:1", "prof-1");
  });

  it("unlinkCharacter calls UnlinkCharacter and refreshes profiles", async () => {
    vi.mocked(UnlinkCharacter).mockResolvedValueOnce(undefined);
    vi.mocked(ListProfiles).mockResolvedValueOnce([]);
    vi.mocked(GetProfileLinks).mockResolvedValueOnce({});

    const store = useProfileStore.getState();
    await store.unlinkCharacter("char:1");

    expect(UnlinkCharacter).toHaveBeenCalledWith("char:1");
  });

  it("duplicateProfile calls DuplicateProfile and refreshes profiles", async () => {
    vi.mocked(DuplicateProfile).mockResolvedValueOnce(new profile.Profile());
    vi.mocked(ListProfiles).mockResolvedValueOnce([]);
    vi.mocked(GetProfileLinks).mockResolvedValueOnce({});

    const store = useProfileStore.getState();
    await store.duplicateProfile("prof-1", "Profile 1 Copy");

    expect(DuplicateProfile).toHaveBeenCalledWith("prof-1", "Profile 1 Copy");
    expect(ListProfiles).toHaveBeenCalled();
  });

  it("renameProfile calls RenameProfile and refreshes profiles", async () => {
    vi.mocked(RenameProfile).mockResolvedValueOnce(undefined);
    vi.mocked(ListProfiles).mockResolvedValueOnce([]);
    vi.mocked(GetProfileLinks).mockResolvedValueOnce({});

    const store = useProfileStore.getState();
    await store.renameProfile("prof-1", "Renamed Profile");

    expect(RenameProfile).toHaveBeenCalledWith("prof-1", "Renamed Profile");
    expect(ListProfiles).toHaveBeenCalled();
  });

  it("createSubProfile calls CreateSubProfile and refreshes profiles", async () => {
    vi.mocked(CreateSubProfile).mockResolvedValueOnce(new profile.Profile());
    vi.mocked(ListProfiles).mockResolvedValueOnce([]);
    vi.mocked(GetProfileLinks).mockResolvedValueOnce({});

    const store = useProfileStore.getState();
    await store.createSubProfile("parent-1", "Sub Profile");

    expect(CreateSubProfile).toHaveBeenCalledWith("parent-1", "Sub Profile");
    expect(ListProfiles).toHaveBeenCalled();
  });

  it("resetProfileAddonOverride calls ResetProfileAddonOverride and refreshes profiles", async () => {
    vi.mocked(ResetProfileAddonOverride).mockResolvedValueOnce(undefined);
    vi.mocked(ListProfiles).mockResolvedValueOnce([]);
    vi.mocked(GetProfileLinks).mockResolvedValueOnce({});

    const store = useProfileStore.getState();
    await store.resetProfileAddonOverride("sub-1", "CruxTracker");

    expect(ResetProfileAddonOverride).toHaveBeenCalledWith(
      "sub-1",
      "CruxTracker",
    );
    expect(ListProfiles).toHaveBeenCalled();
  });

  it("setProfileAutoLinkTags and setProfileAddonTagRules persist rules and refresh profiles", async () => {
    const updated = new profile.Profile({
      id: "prof-1",
      name: "Tank Raid",
      auto_link_tags: ["role:tank", "environment:pve"],
      auto_link_match_mode: "all",
    });
    vi.mocked(SetProfileAutoLinkTags).mockResolvedValueOnce(updated);
    vi.mocked(SetProfileAddonTagRules).mockResolvedValueOnce(updated);
    vi.mocked(ListProfiles).mockResolvedValue([updated]);
    vi.mocked(GetEffectiveProfileLinks).mockResolvedValue({
      "char:NA-Tank": new profile.EffectiveCharacterLink({
        character_key: "char:NA-Tank",
        profile_id: "prof-1",
        profile_name: "Tank Raid",
        source: "tag",
      }),
    });

    const store = useProfileStore.getState();
    await store.setProfileAutoLinkTags(
      "prof-1",
      ["role:tank", "environment:pve"],
      "all",
      false,
    );
    expect(SetProfileAutoLinkTags).toHaveBeenCalledWith(
      "prof-1",
      ["role:tank", "environment:pve"],
      "all",
      false,
    );
    expect(
      useProfileStore.getState().effectiveLinks["char:NA-Tank"]?.source,
    ).toBe("tag");

    await store.setProfileAddonTagRules(
      "prof-1",
      [
        new profile.AddonTagRule({
          tags: ["essential"],
          match_mode: "all",
          action: "enable",
        }),
      ],
      true,
    );
    expect(SetProfileAddonTagRules).toHaveBeenCalledWith(
      "prof-1",
      expect.any(Array),
      true,
    );
  });
});
