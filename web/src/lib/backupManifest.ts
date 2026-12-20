import type { BackupManifest } from "./apiTypes";

/** The only full-system backup format this build reads. Older formats are rejected, not migrated. */
const BACKUP_TYPE = "sonde_full_backup_ndjson";
const CURRENT_FORMAT_VERSION = "2.2";
/** The manifest is the first line; only this much of the file is read to find it. */
const MANIFEST_READ_BYTES = 64 * 1024;

export type BackupManifestErrorCode = "empty" | "no_manifest" | "not_sonde" | "unsupported";

export class BackupManifestError extends Error {
  constructor(
    public readonly code: BackupManifestErrorCode,
    /** What the file claimed to be, for the "unsupported" message. */
    public readonly found: { type: string; version: string } = { type: "", version: "" },
  ) {
    super(code);
    this.name = "BackupManifestError";
  }
}

/**
 * Reads and validates the manifest record of a backup without loading the file: the file
 * itself is streamed to the server later. Rejects with `BackupManifestError`.
 */
export async function readBackupManifest(file: Blob): Promise<BackupManifest> {
  if (file.size === 0) throw new BackupManifestError("empty");

  let firstLine: string;
  let record: { type?: unknown; data?: BackupManifest };
  try {
    const prefix = await file.slice(0, Math.min(file.size, MANIFEST_READ_BYTES)).text();
    const newline = prefix.indexOf("\n");
    if (newline < 0) throw new Error("no newline");
    firstLine = prefix.slice(0, newline).replace(/\r$/, "");
    record = JSON.parse(firstLine) as typeof record;
  } catch {
    throw new BackupManifestError("no_manifest");
  }

  const manifest = record.data;
  if (record.type !== "manifest" || !manifest || typeof manifest !== "object") throw new BackupManifestError("not_sonde");
  const found = { type: String(manifest.backupType ?? "unknown"), version: String(manifest.formatVersion ?? "unknown") };
  if (manifest.backupType !== BACKUP_TYPE || manifest.formatVersion !== CURRENT_FORMAT_VERSION) {
    throw new BackupManifestError("unsupported", found);
  }
  // The pepper id ties the archive to the installation's secret; a malformed one means this is not our file.
  if (!/^[0-9a-f]{64}$/i.test(manifest.passwordPepperId ?? "")) throw new BackupManifestError("not_sonde");
  return manifest;
}
