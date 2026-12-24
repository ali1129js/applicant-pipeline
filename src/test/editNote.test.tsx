import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { editNote } from "../domain/moves";
import { generateApplicants } from "../domain/seed";
import type { Applicant } from "../domain/schemas";
import { DEMO_TODAY } from "../lib/demo";
import { STRINGS } from "../lib/i18n";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });

const base: Applicant = {
  ...(seed[0] as Applicant),
  notes: [
    { id: "note-a", body: "First note.", createdAt: "2026-12-01T10:00:00.000Z" },
    { id: "note-b", body: "Second note.", createdAt: "2026-12-02T10:00:00.000Z" },
  ],
};

beforeEach(() => localStorage.clear());

describe("editNote (APP-28)", () => {
  it("replaces the body and keeps the note id and createdAt", () => {
    const next = editNote(base, "note-b", "  Updated second note.  ");
    expect(next?.notes).toEqual([
      { id: "note-a", body: "First note.", createdAt: "2026-12-01T10:00:00.000Z" },
      { id: "note-b", body: "Updated second note.", createdAt: "2026-12-02T10:00:00.000Z" },
    ]);
    expect(base.notes[1]?.body).toBe("Second note.");
  });

  it("cannot save an empty or blank body", () => {
    expect(editNote(base, "note-a", "")).toBeNull();
    expect(editNote(base, "note-a", "   \n ")).toBeNull();
  });

  it("returns null for an unknown note id", () => {
    expect(editNote(base, "note-x", "Text")).toBeNull();
  });
});

async function openDrawer(user: ReturnType<typeof userEvent.setup>) {
  render(<App initialApplicants={[base]} />);
  await user.click(screen.getByRole("button", { name: STRINGS.en.viewProfile(base.name) }));
  return screen.getByRole("dialog", { name: base.name });
}

describe("Edit a note in the detail drawer (APP-28)", () => {
  it("edits a note with Save and keeps the other note", async () => {
    const user = userEvent.setup();
    const drawer = await openDrawer(user);
    const edits = within(drawer).getAllByRole("button", { name: STRINGS.en.editNote });
    expect(edits).toHaveLength(2);

    await user.click(edits[0] as HTMLElement);
    const area = within(drawer).getByLabelText(STRINGS.en.editNoteLabel);
    expect(area).toHaveValue("First note.");
    expect(area).toHaveFocus();

    await user.clear(area);
    await user.type(area, "First note, corrected.");
    await user.click(within(drawer).getByRole("button", { name: STRINGS.en.saveNote }));

    expect(within(drawer).getByText("First note, corrected.")).toBeInTheDocument();
    expect(within(drawer).queryByText("First note.")).toBeNull();
    expect(within(drawer).getByText("Second note.")).toBeInTheDocument();
    expect(within(drawer).queryByLabelText(STRINGS.en.editNoteLabel)).toBeNull();

    // Saved on the stored board.
    expect(JSON.stringify({ ...localStorage })).toContain("First note, corrected.");
  });

  it("cannot save an empty body", async () => {
    const user = userEvent.setup();
    const drawer = await openDrawer(user);
    await user.click(
      within(drawer).getAllByRole("button", { name: STRINGS.en.editNote })[0] as HTMLElement,
    );
    const area = within(drawer).getByLabelText(STRINGS.en.editNoteLabel);
    await user.clear(area);
    await user.type(area, "   ");
    expect(within(drawer).getByRole("button", { name: STRINGS.en.saveNote })).toBeDisabled();
    await user.keyboard("{Enter}");
    expect(within(drawer).getByLabelText(STRINGS.en.editNoteLabel)).toBeInTheDocument();
  });

  it("Cancel and Escape leave the note unchanged and keep the drawer open", async () => {
    const user = userEvent.setup();
    const drawer = await openDrawer(user);
    await user.click(
      within(drawer).getAllByRole("button", { name: STRINGS.en.editNote })[1] as HTMLElement,
    );
    let area = within(drawer).getByLabelText(STRINGS.en.editNoteLabel);
    await user.clear(area);
    await user.type(area, "Changed but cancelled");
    await user.click(within(drawer).getByRole("button", { name: STRINGS.en.cancelNoteEdit }));
    expect(within(drawer).getByText("Second note.")).toBeInTheDocument();
    expect(within(drawer).queryByText("Changed but cancelled")).toBeNull();

    await user.click(
      within(drawer).getAllByRole("button", { name: STRINGS.en.editNote })[1] as HTMLElement,
    );
    area = within(drawer).getByLabelText(STRINGS.en.editNoteLabel);
    await user.type(area, " again");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog", { name: base.name })).toBeInTheDocument();
    expect(within(drawer).getByText("Second note.")).toBeInTheDocument();
    expect(within(drawer).queryByLabelText(STRINGS.en.editNoteLabel)).toBeNull();
  });

  it("shows German labels", async () => {
    const user = userEvent.setup();
    localStorage.setItem("applicant-pipeline.v1.locale", JSON.stringify("de"));
    render(<App initialApplicants={[base]} />);
    await user.click(screen.getByRole("button", { name: STRINGS.de.viewProfile(base.name) }));
    const drawer = screen.getByRole("dialog", { name: base.name });
    await user.click(
      within(drawer).getAllByRole("button", { name: "Bearbeiten" })[0] as HTMLElement,
    );
    expect(within(drawer).getByRole("button", { name: "Speichern" })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Abbrechen" })).toBeInTheDocument();
  });
});
