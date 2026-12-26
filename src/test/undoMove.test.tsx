import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import type { Applicant } from "../domain/schemas";
import { DEMO_TODAY } from "../lib/demo";
import { STRINGS } from "../lib/i18n";
import { KEYS } from "../lib/storage";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });
const applied = seed.find((row) => row.stage === "applied");
const rejected = seed.find((row) => row.stage === "rejected");
if (!applied || !rejected) throw new Error("seed missing applied or rejected");

afterEach(() => {
  vi.useRealTimers();
});

function storedBoard(): Applicant[] {
  return JSON.parse(localStorage.getItem(KEYS.board) ?? "[]") as Applicant[];
}

function storedApplicant(id: string): Applicant | undefined {
  return storedBoard().find((row) => row.id === id);
}

function column(stage: string): HTMLElement {
  return screen.getByTestId("board").querySelector(`[data-stage="${stage}"]`) as HTMLElement;
}

function liveText(): string {
  return document.querySelector(".undo-move-live")?.textContent ?? "";
}

describe("undo the last stage move (APP-32)", () => {
  it("offers Undo after a normal move and restores the applicant exactly", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    expect(screen.queryByRole("button", { name: STRINGS.en.undoMove })).not.toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo(applied.name) }),
      "screening",
    );
    expect(
      within(column("screening")).getByRole("heading", { name: applied.name }),
    ).toBeInTheDocument();
    expect(screen.getByText(STRINGS.en.movedTo(applied.name, "Screening"))).toBeInTheDocument();
    const moved = storedApplicant(applied.id);
    expect(moved?.history.length).toBe(applied.history.length + 1);

    await user.click(screen.getByRole("button", { name: "Undo" }));

    expect(
      within(column("applied")).getByRole("heading", { name: applied.name }),
    ).toBeInTheDocument();
    expect(storedApplicant(applied.id)).toEqual(applied);
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    expect(liveText()).toBe(STRINGS.en.undoMoveDone(applied.name));
    expect(document.querySelector(".undo-move-live")?.getAttribute("aria-live")).toBe("polite");
  });

  it("restores a rejected applicant with its rejection reason and history", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo(applied.name) }),
      "rejected",
    );
    await user.type(screen.getByLabelText(STRINGS.en.rejectReasonLabel), "Timing did not work.");
    await user.click(screen.getByRole("button", { name: STRINGS.en.rejectConfirm }));
    expect(storedApplicant(applied.id)?.rejectionReason).toBe("Timing did not work.");
    expect(screen.getByText(STRINGS.en.movedTo(applied.name, "Rejected"))).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Undo" }));
    const restored = storedApplicant(applied.id);
    expect(restored).toEqual(applied);
    expect(restored?.rejectionReason).toBeUndefined();
    expect(restored?.history).toEqual(applied.history);
  });

  it("restores a rejected applicant moved onward, including its old reason", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    expect(rejected.rejectionReason).toBeTruthy();
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo(rejected.name) }),
      "screening",
    );
    expect(storedApplicant(rejected.id)?.rejectionReason).toBeUndefined();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(storedApplicant(rejected.id)).toEqual(rejected);
  });

  it("only lets the latest move be undone", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo(applied.name) }),
      "screening",
    );
    const afterFirst = storedApplicant(applied.id)!;
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo(applied.name) }),
      "interview",
    );
    expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(1);
    expect(screen.getByText(STRINGS.en.movedTo(applied.name, "Interview"))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(storedApplicant(applied.id)).toEqual(afterFirst);
  });

  it("hides the notice after another board change", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo(applied.name) }),
      "screening",
    );
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: STRINGS.en.resetDemo }));
    await user.click(screen.getByRole("button", { name: STRINGS.en.resetConfirm }));
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
  });

  it("hides the notice after about 10 seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<App initialApplicants={seed} />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo(applied.name) }),
      "screening",
    );
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
  });

  it("shows the German notice and undo label", async () => {
    localStorage.setItem(KEYS.locale, JSON.stringify("de"));
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.de.moveTo(applied.name) }),
      "screening",
    );
    expect(
      screen.getByText(STRINGS.de.movedTo(applied.name, STRINGS.de.stageLabel.screening)),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Rückgängig" }));
    expect(storedApplicant(applied.id)).toEqual(applied);
    expect(liveText()).toBe(STRINGS.de.undoMoveDone(applied.name));
  });
});
