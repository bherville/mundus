import { describe, it, expect } from "vitest";
import { getAddonQueueStatus, QueueTask } from "./queueStore";

describe("getAddonQueueStatus", () => {
  it("matches target_id strictly when present and does not falsely match substring addon IDs or folder names", () => {
    const tasks: QueueTask[] = [
      {
        id: "task-1",
        type: "Download",
        target_id: "1234",
        name: "Downloading: CoolAddon",
        status: "Running",
        progress: "50%",
        logs: [],
      },
    ];

    // Target addon matches
    expect(getAddonQueueStatus("1234", "CoolAddon", tasks)).toBe("upgrading");

    // Addon whose ID is a substring of target_id ("12", "34", "1", "4") should NOT match
    expect(getAddonQueueStatus("12", "OtherAddon", tasks)).toBeUndefined();
    expect(getAddonQueueStatus("34", "OtherAddon", tasks)).toBeUndefined();
    expect(getAddonQueueStatus("1", "OtherAddon", tasks)).toBeUndefined();

    // Addon whose folderName is a substring of the task name (e.g. "Cool") should NOT match if target_id differs
    expect(getAddonQueueStatus("9999", "Cool", tasks)).toBeUndefined();
  });

  it("handles Queued status correctly", () => {
    const tasks: QueueTask[] = [
      {
        id: "task-2",
        type: "Download",
        target_id: "5678",
        name: "Download ID: 5678",
        status: "Queued",
        progress: "0%",
        logs: [],
      },
    ];

    expect(getAddonQueueStatus("5678", "SomeFolder", tasks)).toBe("queued");
  });

  it("falls back to name matching only if target_id is missing and requires exact name match", () => {
    const tasks: QueueTask[] = [
      {
        id: "task-3",
        type: "Reinstall",
        name: "MyAddonFolder",
        status: "Running",
        progress: "0%",
        logs: [],
      },
    ];

    expect(getAddonQueueStatus(undefined, "MyAddonFolder", tasks)).toBe("upgrading");
    // Substring of folder name should NOT match
    expect(getAddonQueueStatus(undefined, "Addon", tasks)).toBeUndefined();
  });
});
