import { z } from "zod";
import {
  DEFAULT_LOCALE,
  DEFAULT_MOTION,
  DEFAULT_THEME,
  LOCALE_NAMES,
  MOTION_NAMES,
  THEME_NAMES,
} from "./types";
import type { Applicant } from "../domain/schemas";
import type { LocaleName, MotionName, ThemeName } from "./types";
import { applicantsSchema } from "./boardBackup";

export {
  BOARD_BACKUP_APP,
  BOARD_BACKUP_VERSION,
  applicantsSchema,
  boardBackupSchema,
  downloadBoardBackup,
  importBoardBackupSafely,
  parseBoardBackup,
  readFileText,
  serializeBoardBackup,
  type BoardBackup,
  type ParseBoardBackupResult,
} from "./boardBackup";

export const KEYS = {
  theme: "applicant-pipeline.v1.theme",
  motion: "applicant-pipeline.v1.motion",
  locale: "applicant-pipeline.v1.locale",
  board: "applicant-pipeline.v1.board",
  boardRecovery: "applicant-pipeline.v1.board.recovery",
} as const;

export const themeSchema = z.enum(THEME_NAMES);
export const motionSchema = z.enum(MOTION_NAMES);
export const localeSchema = z.enum(LOCALE_NAMES);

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

export interface BoardRecovery {
  /** The original raw value, or null when the browser storage itself could not be read. */
  raw: string | null;
  copied: boolean;
}

function isReadableBoard(raw: string): boolean {
  try {
    return applicantsSchema.safeParse(JSON.parse(raw)).success;
  } catch {
    return false;
  }
}

/** Copy an unreadable value without replacing a different, earlier recovery copy. */
function preserveUnreadableBoard(raw: string): boolean {
  try {
    let key: string = KEYS.boardRecovery;
    for (let index = 2; ; index += 1) {
      const existing = localStorage.getItem(key);
      if (existing === raw) return true;
      if (existing === null) {
        localStorage.setItem(key, raw);
        return localStorage.getItem(key) === raw;
      }
      key = `${KEYS.boardRecovery}.${index}`;
    }
  } catch {
    return false;
  }
}

/** Open the board and preserve unreadable data before anything can write to it. */
export function openBoard(fallback: () => Applicant[]): {
  applicants: Applicant[];
  recovery: BoardRecovery | null;
} {
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEYS.board);
  } catch {
    return { applicants: fallback(), recovery: { raw: null, copied: false } };
  }
  if (raw === null) return { applicants: fallback(), recovery: null };
  try {
    const parsed = applicantsSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return { applicants: parsed.data, recovery: null };
  } catch {
    /* Invalid JSON is preserved below. */
  }
  return {
    applicants: fallback(),
    recovery: { raw, copied: preserveUnreadableBoard(raw) },
  };
}

/** APP-37: returns false when the board could not be saved. Unreadable data is never lost. */
export function writeBoard(applicants: readonly Applicant[], preserveExisting = false): boolean {
  try {
    const raw = localStorage.getItem(KEYS.board);
    if (
      raw !== null &&
      (preserveExisting || !isReadableBoard(raw)) &&
      !preserveUnreadableBoard(raw)
    ) {
      return false;
    }
    localStorage.setItem(KEYS.board, JSON.stringify(applicants));
    return true;
  } catch {
    return false;
  }
}
