function sanitizeHandle(handle?: string): string {
  return (handle || "")
    .trim()
    .replace(/^@+/, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "");
}

export function buildRecoveryKeyFileContent(
  recoveryKey: string,
  handle?: string,
): string {
  const cleanHandle = sanitizeHandle(handle);
  const lines = [
    "Mundus Portable Recovery Key",
    "Keep this file private and store it in a password manager or safe backup location.",
  ];
  if (cleanHandle) {
    lines.push(`Handle: @${cleanHandle}`);
  }
  lines.push("", recoveryKey.trim(), "");
  return lines.join("\n");
}

function getRecoveryKeyFilename(handle?: string): string {
  const cleanHandle = sanitizeHandle(handle);
  return cleanHandle
    ? `mundus-recovery-key-${cleanHandle}.txt`
    : "mundus-recovery-key.txt";
}

function hasWailsSaveRecoveryKey(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as {
      go?: { main?: { App?: { SaveRecoveryKeyToFile?: unknown } } };
    }).go?.main?.App?.SaveRecoveryKeyToFile === "function"
  );
}

/**
 * Saves the Portable Recovery Key via the native Wails Save dialog when available,
 * falling back to a browser Blob download otherwise. Returns false if the user cancelled.
 */
export async function downloadRecoveryKey(
  recoveryKey: string,
  handle?: string,
): Promise<boolean> {
  const trimmed = recoveryKey.trim();
  if (!trimmed) return false;

  if (hasWailsSaveRecoveryKey()) {
    const saveFn = (
      window as unknown as {
        go: {
          main: {
            App: {
              SaveRecoveryKeyToFile: (
                key: string,
                handle: string,
              ) => Promise<string>;
            };
          };
        };
      }
    ).go.main.App.SaveRecoveryKeyToFile;
    const savedPath = await saveFn(trimmed, handle || "");
    return Boolean(savedPath);
  }

  if (typeof document === "undefined" || typeof URL === "undefined") {
    return false;
  }

  const content = buildRecoveryKeyFileContent(trimmed, handle);
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = getRecoveryKeyFilename(handle);
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
