import { StrictMode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import { DEMO_TODAY } from "../lib/demo";
import { STRINGS } from "../lib/i18n";
import {
  KEYS,
  parseBoardBackup,
  readBoard,
  serializeBoardBackup,
  writeBoard,
} from "../lib/storage";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });
const applied = seed.find((row) => row.stage === "applied");
if (!applied) throw new Error("seed missing applied");
const person = applied;
const t = STRINGS.en;
const broken = '[{"id": "broken"';

afterEach(() => {
  vi.restoreAllMocks();
});

function failWrites(shouldFail: (key: string) => boolean): void {
  const original = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
    this: Storage,
    key: string,
    value: string,
  ) {
    if (shouldFail(key)) {
      throw new DOMException("Storage is full", "QuotaExceededError");
    }
    original.call(this, key, value);
  });
}

async function moveFirst(): Promise<void> {
  const user = userEvent.setup();
  await user.selectOptions(
    screen.getByRole("combobox", { name: t.moveTo(person.name) }),
    "screening",
  );
}

function captureDownloads() {
  const downloads: { name: string; blob: Blob }[] = [];
  let latest: Blob | null = null;
  vi.spyOn(URL, "createObjectURL").mockImplementation((obj) => {
    latest = obj as Blob;
    return "blob:test";
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    if (latest) downloads.push({ name: this.download, blob: latest });
  });
  return downloads;
}

function readBlob(blob: Blob | undefined): Promise<string> {
  if (!blob) throw new Error("no download");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error ?? new Error("Could not read blob"));
    reader.readAsText(blob);
  });
}

describe("board storage failures (APP-37)", () => {
  it("starts a first visit with demo applicants without writing or warning", () => {
    render(<App />);
    expect(screen.getByRole("combobox", { name: t.moveTo(person.name) })).toHaveValue("applied");
    expect(localStorage.getItem(KEYS.board)).toBeNull();
    expect(localStorage.getItem(KEYS.boardRecovery)).toBeNull();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("saves a valid board and reports success", async () => {
    expect(writeBoard(seed)).toBe(true);
    render(<App />);
    await moveFirst();
    expect(readBoard(() => []).find((row) => row.id === person.id)?.stage).toBe("screening");
    expect(localStorage.getItem(KEYS.boardRecovery)).toBeNull();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps showing a warning after a quota error until a retry saves", async () => {
    expect(writeBoard(seed)).toBe(true);
    const user = userEvent.setup();
    render(<App />);
    failWrites((key) => key === KEYS.board);

    expect(writeBoard([])).toBe(false);
    await moveFirst();
    expect(screen.getByRole("alert")).toHaveTextContent(t.saveFailed);
    expect(readBoard(() => [])).toEqual(seed);

    await user.click(screen.getByRole("button", { name: t.saveRetry }));
    expect(screen.getByRole("alert")).toHaveTextContent(t.saveFailed);

    vi.restoreAllMocks();
    await user.click(screen.getByRole("button", { name: t.saveRetry }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(readBoard(() => []).find((row) => row.id === person.id)?.stage).toBe("screening");
  });

  it("downloads the current unsaved board as a backup", async () => {
    expect(writeBoard(seed)).toBe(true);
    const user = userEvent.setup();
    const downloads = captureDownloads();
    render(<App />);
    failWrites((key) => key === KEYS.board);
    await moveFirst();

    await user.click(screen.getByRole("button", { name: t.saveFailedDownload }));
    expect(downloads[0]?.name).toMatch(/^applicant-pipeline-backup-.*\.json$/);
    const parsed = parseBoardBackup(await readBlob(downloads[0]?.blob));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.applicants.find((row) => row.id === person.id)?.stage).toBe("screening");
    }
    expect(screen.getByRole("alert")).toHaveTextContent(t.saveFailed);

    vi.restoreAllMocks();
    await user.click(screen.getByRole("button", { name: t.saveRetry }));
    expect(screen.queryByText(t.saveFailed)).not.toBeInTheDocument();
  });

  it.each([broken, JSON.stringify([{ id: "bad" }])])(
    "preserves unreadable data %s before later writes",
    async (raw) => {
      localStorage.setItem(KEYS.board, raw);
      const downloads = captureDownloads();
      render(
        <StrictMode>
          <App />
        </StrictMode>,
      );
      expect(localStorage.getItem(KEYS.board)).toBe(raw);
      expect(localStorage.getItem(KEYS.boardRecovery)).toBe(raw);
      expect(screen.getByRole("alert")).toHaveTextContent(t.recoveryCopied);

      await moveFirst();
      expect(readBoard(() => []).find((row) => row.id === person.id)?.stage).toBe("screening");
      expect(localStorage.getItem(KEYS.boardRecovery)).toBe(raw);

      await userEvent.setup().click(screen.getByRole("button", { name: t.recoveryDownload }));
      expect(downloads[0]?.name).toMatch(/^applicant-pipeline-recovery-.*\.txt$/);
      expect(await readBlob(downloads[0]?.blob)).toBe(raw);
    },
  );

  it("does not replace an earlier recovery copy", async () => {
    localStorage.setItem(KEYS.boardRecovery, "earlier unreadable data");
    localStorage.setItem(KEYS.board, broken);
    render(<App />);
    await moveFirst();
    expect(localStorage.getItem(KEYS.boardRecovery)).toBe("earlier unreadable data");
    expect(localStorage.getItem(KEYS.boardRecovery + ".2")).toBe(broken);
  });

  it("restores a backup from the unreadable data alert", async () => {
    localStorage.setItem(KEYS.board, broken);
    const user = userEvent.setup();
    render(<App />);
    const openPicker = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    await user.click(screen.getByRole("button", { name: t.recoveryRestore }));
    expect(openPicker).toHaveBeenCalledTimes(1);

    const restored = seed.slice(0, 3);
    fireEvent.change(screen.getByLabelText(t.importBoard), {
      target: {
        files: [
          new File([serializeBoardBackup(restored)], "backup.json", { type: "application/json" }),
        ],
      },
    });
    await screen.findByRole("dialog", { name: t.importTitle });
    await user.click(screen.getByRole("button", { name: t.importConfirm }));
    await waitFor(() => expect(readBoard(() => [])).toEqual(restored));
    expect(localStorage.getItem(KEYS.boardRecovery)).toBe(broken);
  });

  it("does not overwrite unreadable data when the recovery copy cannot be written", async () => {
    localStorage.setItem(KEYS.board, broken);
    const user = userEvent.setup();
    const downloads = captureDownloads();
    failWrites((key) => key.startsWith(KEYS.boardRecovery));
    render(<App />);

    expect(screen.getByRole("alert")).toHaveTextContent(t.recoveryNotCopied);
    await moveFirst();
    expect(localStorage.getItem(KEYS.board)).toBe(broken);
    expect(screen.getByText(t.saveFailed)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: t.recoveryDownload }));
    expect(await readBlob(downloads[0]?.blob)).toBe(broken);

    await user.click(screen.getByRole("button", { name: t.saveRetry }));
    expect(localStorage.getItem(KEYS.board)).toBe(broken);

    vi.restoreAllMocks();
    await user.click(screen.getByRole("button", { name: t.saveRetry }));
    expect(localStorage.getItem(KEYS.boardRecovery)).toBe(broken);
    expect(readBoard(() => []).find((row) => row.id === person.id)?.stage).toBe("screening");
    expect(screen.queryByText(t.saveFailed)).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(t.recoveryCopied);
  });

  it("shows storage warnings in German", async () => {
    localStorage.setItem(KEYS.locale, JSON.stringify("de"));
    localStorage.setItem(KEYS.board, broken);
    render(<App />);
    expect(screen.getByRole("alert")).toHaveTextContent(STRINGS.de.recoveryCopied);
    expect(screen.getByRole("button", { name: STRINGS.de.recoveryRestore })).toBeInTheDocument();

    failWrites((key) => key === KEYS.board);
    await userEvent
      .setup()
      .selectOptions(
        screen.getByRole("combobox", { name: STRINGS.de.moveTo(person.name) }),
        "screening",
      );
    expect(screen.getByText(STRINGS.de.saveFailed)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: STRINGS.de.saveRetry })).toBeInTheDocument();
  });
});
