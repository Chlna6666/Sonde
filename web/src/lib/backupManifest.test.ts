import { expect, test } from "vitest";
import { BackupManifestError, readBackupManifest } from "./backupManifest";

const manifest = {
  formatVersion: "2.2",
  backupType: "sonde_full_backup_ndjson",
  exportedAt: 1_760_000_000_000,
  serverVersion: "0.1.12",
  passwordPepperId: "a".repeat(64),
  containsSecrets: true,
  totpSecretsIncluded: false,
  ephemeralAuthStateIncluded: false,
  generatedRollupsIncluded: true,
};

function backup(firstRecord: unknown, ...rest: unknown[]): Blob {
  return new Blob([ [firstRecord, ...rest].map((record) => `${JSON.stringify(record)}\n`).join("") ]);
}

test("reads the manifest without touching the records that follow", async () => {
  const file = backup({ type: "manifest", data: manifest }, { type: "application", data: { id: "a" } });
  await expect(readBackupManifest(file)).resolves.toEqual(manifest);
});

test("reads only the first 64 KiB, so a large file is not loaded into memory", async () => {
  const head = `${JSON.stringify({ type: "manifest", data: manifest })}\n`;
  const hugeRecord = JSON.stringify({ type: "event", data: { padding: "x".repeat(200_000) } });
  const file = new Blob([head, hugeRecord]);
  expect(file.size).toBeGreaterThan(64 * 1024);
  await expect(readBackupManifest(file)).resolves.toEqual(manifest);
});

test("rejects an empty file", async () => {
  await expect(readBackupManifest(new Blob([]))).rejects.toMatchObject({ code: "empty" });
});

test("rejects a file whose first line is not JSON or has no line break", async () => {
  await expect(readBackupManifest(new Blob(["not json\n"]))).rejects.toMatchObject({ code: "no_manifest" });
  await expect(readBackupManifest(new Blob([JSON.stringify({ type: "manifest", data: manifest })]))).rejects.toMatchObject({
    code: "no_manifest",
  });
});

test("rejects files that are not Sonde backups", async () => {
  await expect(readBackupManifest(backup({ type: "other", data: manifest }))).rejects.toMatchObject({ code: "not_sonde" });
  await expect(readBackupManifest(backup({ type: "manifest" }))).rejects.toBeInstanceOf(BackupManifestError);
});

test("reports an unsupported type or version with what the file claimed to be", async () => {
  const wrongType = { ...manifest, backupType: "sonde_backup" };
  const wrongVersion = { ...manifest, formatVersion: "2.1" };

  const type = await readBackupManifest(backup({ type: "manifest", data: wrongType })).catch((cause: unknown) => cause);
  expect(type).toMatchObject({ code: "unsupported", found: { type: "sonde_backup", version: "2.2" } });

  const version = await readBackupManifest(backup({ type: "manifest", data: wrongVersion })).catch((cause: unknown) => cause);
  expect(version).toMatchObject({ code: "unsupported", found: { type: "sonde_full_backup_ndjson", version: "2.1" } });
});

test("rejects a malformed pepper id", async () => {
  for (const passwordPepperId of ["", "abc", "z".repeat(64), undefined]) {
    const file = backup({ type: "manifest", data: { ...manifest, passwordPepperId } });
    await expect(readBackupManifest(file)).rejects.toMatchObject({ code: "not_sonde" });
  }
});

test("tolerates a CRLF line ending before the records", async () => {
  const text = `${JSON.stringify({ type: "manifest", data: manifest })}\r\n{"type":"event"}\n`;
  await expect(readBackupManifest(new Blob([text]))).resolves.toEqual(manifest);
});
