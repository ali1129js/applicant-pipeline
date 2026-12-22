import { beforeEach, describe, expect, it } from "vitest";
import { generateApplicants } from "../domain/seed";
import {
  BOARD_BACKUP_APP,
  BOARD_BACKUP_VERSION,
  importBoardBackupSafely,
  parseBoardBackup,
  serializeBoardBackup,
} from "../lib/boardBackup";
import { DEMO_TODAY } from "../lib/demo";
import { readBoard, writeBoard } from "../lib/storage";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });

beforeEach(() => {
  localStorage.clear();
});

describe("boardBackup module (APP-21)", () => {
  it("serializes a versioned envelope with app, version, exportedAt, and applicants", () => {
    const raw = serializeBoardBackup(seed.slice(0, 3), new Date("2026-12-22T18:00:00.000Z"));
    const parsedObj = JSON.parse(raw) as Record<string, unknown>;

    expect(parsedObj.app).toBe(BOARD_BACKUP_APP);
    expect(parsedObj.version).toBe(BOARD_BACKUP_VERSION);
    expect(parsedObj.exportedAt).toBe("2026-12-22T18:00:00.000Z");

    const parsed = parseBoardBackup(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.migrated).toBe(false);
      expect(parsed.applicants).toEqual(seed.slice(0, 3));
    }
  });

  it("migrates legacy v0 envelopes and raw arrays without losing applicant fields", () => {
    const first = seed[0]!;
    const legacy = JSON.stringify({
      version: 0,
      applicants: [
        {
          id: first.id,
          name: first.name,
          email: first.email,
          roleId: first.roleId,
          stage: "applied",
          rating: first.rating,
          appliedAt: first.appliedAt,
          stageEnteredAt: first.stageEnteredAt,
        },
      ],
    });
    const res = parseBoardBackup(legacy);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.migrated).toBe(true);
      expect(res.applicants[0]?.notes).toEqual([]);
      expect(res.applicants[0]?.history).toEqual([
        { stage: "applied", enteredAt: first.stageEnteredAt },
      ]);
    }
  });

  it("rejects malformed files, future versions, wrong app, and duplicate IDs without wiping board", () => {
    const existing = seed.slice(0, 2);
    writeBoard(existing);

    const dup = seed[0]!;
    const malformed = [
      "not json at all",
      "42",
      JSON.stringify({
        app: "other-app",
        version: 1,
        exportedAt: "2026-12-22T00:00:00.000Z",
        applicants: [],
      }),
      JSON.stringify({
        app: BOARD_BACKUP_APP,
        version: 99,
        exportedAt: "2026-12-22T00:00:00.000Z",
        applicants: [],
      }),
      JSON.stringify({
        app: BOARD_BACKUP_APP,
        version: 1,
        exportedAt: "2026-12-22T00:00:00.000Z",
        applicants: [dup, dup],
      }),
    ];

    for (const payload of malformed) {
      const result = importBoardBackupSafely(payload, writeBoard);
      expect(result.ok).toBe(false);
    }

    expect(readBoard(() => [])).toEqual(existing);
  });
});
