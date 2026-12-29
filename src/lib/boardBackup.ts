import { z } from "zod";
import { applicantSchema, type Applicant } from "../domain/schemas";

export const BOARD_BACKUP_APP = "applicant-pipeline" as const;
export const BOARD_BACKUP_VERSION = 1 as const;

export const applicantsSchema = z.array(applicantSchema);

export const boardBackupSchema = z.object({
  app: z.literal(BOARD_BACKUP_APP),
  version: z.literal(BOARD_BACKUP_VERSION),
  exportedAt: z.iso.datetime(),
  applicants: applicantsSchema,
});
export type BoardBackup = z.infer<typeof boardBackupSchema>;

export type ParseBoardBackupResult =
  { ok: true; applicants: Applicant[]; migrated: boolean } | { ok: false; error: string };

export function serializeBoardBackup(
  applicants: readonly Applicant[],
  now: Date = new Date(),
): string {
  const payload: BoardBackup = {
    app: BOARD_BACKUP_APP,
    version: BOARD_BACKUP_VERSION,
    exportedAt: now.toISOString(),
    applicants: applicantsSchema.parse(applicants),
  };
  return JSON.stringify(payload, null, 2);
}

function normalizeLegacyApplicant(row: unknown): unknown {
  if (typeof row !== "object" || row === null || Array.isArray(row)) return row;
  const obj = row as Record<string, unknown>;
  const notes = obj.notes === undefined ? [] : obj.notes;
  const history =
    obj.history === undefined &&
    typeof obj.stage === "string" &&
    typeof obj.stageEnteredAt === "string"
      ? [{ stage: obj.stage, enteredAt: obj.stageEnteredAt }]
      : obj.history;
  return { ...obj, notes, history };
}

function checkUniqueIds(applicants: readonly Applicant[]): string | null {
  const seen = new Set<string>();
  for (const applicant of applicants) {
    if (seen.has(applicant.id)) {
      return `Duplicate applicant id: ${applicant.id}`;
    }
    seen.add(applicant.id);
  }
  return null;
}

export function parseBoardBackup(raw: string): ParseBoardBackupResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "File is not valid JSON" };
  }

  // Raw Applicant[] array (original localStorage board shape) -> migrate cleanly
  if (Array.isArray(data)) {
    const normalized = data.map(normalizeLegacyApplicant);
    const parsed = applicantsSchema.safeParse(normalized);
    if (parsed.success) {
      const dup = checkUniqueIds(parsed.data);
      if (dup) return { ok: false, error: dup };
      return { ok: true, applicants: parsed.data, migrated: true };
    }
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "Invalid board array",
    };
  }

  if (typeof data !== "object" || data === null) {
    return { ok: false, error: "Backup root must be a JSON object or array" };
  }

  const record = data as Record<string, unknown>;

  if (typeof record.version === "number" && record.version > BOARD_BACKUP_VERSION) {
    return {
      ok: false,
      error: `Unsupported future backup version (${record.version})`,
    };
  }

  const current = boardBackupSchema.safeParse(data);
  if (current.success) {
    const dup = checkUniqueIds(current.data.applicants);
    if (dup) return { ok: false, error: dup };
    return { ok: true, applicants: current.data.applicants, migrated: false };
  }

  // Legacy v0 envelope: { version: 0, applicants: [...] } or { applicants: [...] } without app
  if (
    !("app" in record) &&
    (record.version === undefined || record.version === 0) &&
    Array.isArray(record.applicants)
  ) {
    const normalized = record.applicants.map(normalizeLegacyApplicant);
    const parsed = applicantsSchema.safeParse(normalized);
    if (parsed.success) {
      const dup = checkUniqueIds(parsed.data);
      if (dup) return { ok: false, error: dup };
      return { ok: true, applicants: parsed.data, migrated: true };
    }
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: issue
        ? `${issue.path.join(".") || "root"}: ${issue.message}`
        : "Invalid legacy backup",
    };
  }

  const issue = current.error.issues[0];
  return {
    ok: false,
    error: issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "Invalid backup format",
  };
}

/** Migrate-never-wipe helper: validates and migrates before persisting; never wipes on failure. */
export function importBoardBackupSafely(
  raw: string,
  persist: (applicants: readonly Applicant[]) => void,
): ParseBoardBackupResult {
  const parsed = parseBoardBackup(raw);
  if (!parsed.ok) return parsed;
  persist(parsed.applicants);
  return parsed;
}

export function downloadBoardBackup(
  applicants: readonly Applicant[],
  now: Date = new Date(),
): void {
  const json = serializeBoardBackup(applicants, now);
  const day = now.toISOString().slice(0, 10);
  downloadText(json, "application/json", `applicant-pipeline-backup-${day}.json`);
}

/** Download the unreadable stored value exactly as it was, without parsing or changing it. */
export function downloadBoardRecovery(raw: string, now: Date = new Date()): void {
  const day = now.toISOString().slice(0, 10);
  downloadText(raw, "text/plain;charset=utf-8", `applicant-pipeline-recovery-${day}.txt`);
}

function downloadText(text: string, type: string, filename: string): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function readFileText(file: File): Promise<string> {
  if (typeof file.text === "function") return file.text();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsText(file);
  });
}
