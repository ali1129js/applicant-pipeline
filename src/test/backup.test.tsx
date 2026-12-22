import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import { DEMO_TODAY } from "../lib/demo";
import {
  KEYS,
  parseBoardBackup,
  readBoard,
  serializeBoardBackup,
  writeBoard,
} from "../lib/storage";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });

beforeEach(() => {
  localStorage.clear();
});

describe("board JSON backup export and import (APP-17)", () => {
  it("round-trips the versioned board backup without losing fields", () => {
    const json = serializeBoardBackup(seed, new Date("2026-12-22T12:00:00.000Z"));
    const parsed = parseBoardBackup(json);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.migrated).toBe(false);
    expect(parsed.applicants).toEqual(seed);
  });

  it("migrates raw board arrays and legacy v0 backup envelopes", () => {
    const rawArray = JSON.stringify(seed.slice(0, 2));
    const arrayResult = parseBoardBackup(rawArray);
    expect(arrayResult.ok).toBe(true);
    if (arrayResult.ok) {
      expect(arrayResult.migrated).toBe(true);
      expect(arrayResult.applicants).toHaveLength(2);
    }

    const first = seed[0]!;
    const legacyV0 = JSON.stringify({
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
    const legacyResult = parseBoardBackup(legacyV0);
    expect(legacyResult.ok).toBe(true);
    if (legacyResult.ok) {
      expect(legacyResult.migrated).toBe(true);
      expect(legacyResult.applicants[0]?.notes).toEqual([]);
      expect(legacyResult.applicants[0]?.history).toHaveLength(1);
    }
  });

  it("rejects invalid JSON, future versions, and invalid applicants without wiping storage", () => {
    writeBoard(seed.slice(0, 3));

    const badPayloads = [
      "{bad json",
      JSON.stringify({
        app: "applicant-pipeline",
        version: 9,
        exportedAt: "2026-12-22T12:00:00.000Z",
        applicants: seed,
      }),
      JSON.stringify({
        app: "other-app",
        version: 1,
        exportedAt: "2026-12-22T12:00:00.000Z",
        applicants: seed,
      }),
      JSON.stringify([
        {
          ...seed[0]!,
          stage: "rejected",
          rejectionReason: undefined,
        },
      ]),
    ];

    for (const payload of badPayloads) {
      const res = parseBoardBackup(payload);
      expect(res.ok).toBe(false);
    }

    expect(readBoard(() => [])).toHaveLength(3);
  });

  it("requires ConfirmDialog before replacing board data and preserves board on invalid file", async () => {
    const user = userEvent.setup();
    const initial = seed.slice(0, 2);
    const imported = seed.slice(2, 5);
    writeBoard(initial);

    render(<App />);
    const fileInput = screen.getByLabelText("Import JSON") as HTMLInputElement;

    // 1. Invalid file shows alert and does not touch board
    const badFile = new File(["{not json"], "bad.json", { type: "application/json" });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Could not import backup/),
    );
    expect(readBoard(() => [])).toHaveLength(2);

    // 2. Valid file opens ConfirmDialog; canceling keeps existing board
    const goodFile = new File([serializeBoardBackup(imported)], "backup.json", {
      type: "application/json",
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });
    const dialog = await screen.findByRole("dialog", { name: "Replace board from backup?" });
    expect(dialog).toHaveTextContent("3 applicant(s)");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(readBoard(() => [])).toHaveLength(2);

    // 3. Re-uploading and confirming replaces board and persists to localStorage
    const goodFile2 = new File([serializeBoardBackup(imported)], "backup.json", {
      type: "application/json",
    });
    fireEvent.change(fileInput, { target: { files: [goodFile2] } });
    await screen.findByRole("dialog", { name: "Replace board from backup?" });
    await user.click(screen.getByRole("button", { name: "Import" }));

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Imported 3 applicant(s) from backup."),
    );
    expect(JSON.parse(localStorage.getItem(KEYS.board) ?? "[]")).toHaveLength(3);
  });
});
