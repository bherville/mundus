import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  buildRecoveryKeyFileContent,
  downloadRecoveryKey,
} from "./recoveryKey";

describe("recoveryKey download helper", () => {
  const originalGo = (window as any).go;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    delete (window as any).go;
  });

  afterEach(() => {
    (window as any).go = originalGo;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.restoreAllMocks();
  });

  it("formats recovery key file content with optional sanitized handle", () => {
    const content = buildRecoveryKeyFileContent(
      "mundus-key-v1:abc123",
      "@dragon_born",
    );
    expect(content).toContain("Handle: @dragon_born");
    expect(content).toContain("mundus-key-v1:abc123");
  });

  it("uses native Wails SaveRecoveryKeyToFile when available and returns false on cancel", async () => {
    const saveMock = vi
      .fn()
      .mockResolvedValueOnce("/tmp/mundus-recovery-key-hero.txt")
      .mockResolvedValueOnce("");
    (window as any).go = {
      main: { App: { SaveRecoveryKeyToFile: saveMock } },
    };

    const saved = await downloadRecoveryKey("mundus-key-v1:xyz", "hero");
    expect(saved).toBe(true);
    expect(saveMock).toHaveBeenCalledWith("mundus-key-v1:xyz", "hero");

    const cancelled = await downloadRecoveryKey("mundus-key-v1:xyz", "hero");
    expect(cancelled).toBe(false);
  });

  it("falls back to Blob download when Wails binding is unavailable", async () => {
    URL.createObjectURL = vi.fn().mockReturnValue("blob:mock-url");
    URL.revokeObjectURL = vi.fn();

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const ok = await downloadRecoveryKey("mundus-key-v1:browser", "@test");
    expect(ok).toBe(true);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});
