import { z } from "zod";
import {
  DEFAULT_LOCALE,
  DEFAULT_MOTION,
  DEFAULT_THEME,
  LOCALE_NAMES,
  MOTION_NAMES,
  THEME_NAMES,
} from "./types";
import { applicantSchema, type Applicant } from "../domain/schemas";
import type { LocaleName, MotionName, ThemeName } from "./types";

export const KEYS = {
  theme: "applicant-pipeline.v1.theme",
  motion: "applicant-pipeline.v1.motion",
  locale: "applicant-pipeline.v1.locale",
  board: "applicant-pipeline.v1.board",
} as const;

export const BOARD_BACKUP_APP = "applicant-pipeline" as const;
export const BOARD_BACKUP_VERSION = 1 as const;

export const themeSchema = z.enum(THEME_NAMES);
export const motionSchema = z.enum(MOTION_NAMES);
export const localeSchema = z.enum(LOCALE_NAMES);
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

/** Reads and validates a value. Missing, corrupt or wrong-shaped data gives the fallback. */
export function readStored<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

/** Storage can be full or blocked; the app still works, it just forgets. */
export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function defaultTheme(): ThemeName {
  return DEFAULT_THEME;
}

export function defaultMotion(): MotionName {
  return DEFAULT_MOTION;
}

export function defaultLocale(): LocaleName {
  return DEFAULT_LOCALE;
}

export function readBoard(fallback: () => Applicant[]): Applicant[] {
  try {
    const raw = localStorage.getItem(KEYS.board);
    if (raw === null) return fallback();
    const parsed = applicantsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback();
  } catch {
    return fallback();
  }
}

export function writeBoard(applicants: readonly Applicant[]): void {
  writeStored(KEYS.board, applicants);
}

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

export function parseBoardBackup(raw: string): ParseBoardBackupResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "File is not valid JSON" };
  }

  // Raw Applicant[] array (original localStorage board shape) -> migrate cleanly
  if (Array.isArray(data)) {
    const parsed = applicantsSchema.safeParse(data);
    if (parsed.success) {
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

export function downloadBoardBackup(
  applicants: readonly Applicant[],
  now: Date = new Date(),
): void {
  const json = serializeBoardBackup(applicants, now);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const day = now.toISOString().slice(0, 10);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `applicant-pipeline-backup-${day}.json`;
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
