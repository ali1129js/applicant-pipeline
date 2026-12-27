import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { restoreNote } from "../domain/moves";
import { generateApplicants } from "../domain/seed";
import type { Applicant } from "../domain/schemas";
import { applicantMarkdown } from "../lib/applicantMarkdown";
import { DEMO_TODAY } from "../lib/demo";
import { DEFAULT_FILTERS, matchesFilters } from "../lib/filters";
import { STRINGS } from "../lib/i18n";
import { readBoard } from "../lib/storage";

const failure = vi.hoisted(() => ({ remove: false }));
vi.mock("../graphql/execute", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../graphql/execute")>();
  return {
    ...actual,
    runGraphql: (...args: Parameters<typeof actual.runGraphql>) => {
      if (failure.remove && args[0].includes("removeNote")) {
        return { data: null, errors: [new Error("failed")], applicants: args[1].applicants };
      }
      return actual.runGraphql(...args);
    },
  };
});

const seed = generateApplicants({ referenceDate: DEMO_TODAY });
const notes = [
  { id: "note-a", body: "First note.", createdAt: "2026-12-01T10:00:00.000Z" },
  { id: "note-b", body: "Second note.", createdAt: "2026-12-02T10:00:00.000Z" },
  { id: "note-c", body: "Third note.", createdAt: "2026-12-03T10:00:00.000Z" },
];
const make = (list = notes): Applicant => ({ ...(seed[0] as Applicant), notes: list });

beforeEach(() => {
  localStorage.clear();
  failure.remove = false;
});

type User = ReturnType<typeof userEvent.setup>;

async function open(applicant: Applicant, locale: "en" | "de" = "en") {
  const user = userEvent.setup();
  const view = render(<App initialApplicants={[applicant]} />);
  await user.click(
    screen.getByRole("button", { name: STRINGS[locale].viewProfile(applicant.name) }),
  );
  return { user, view, drawer: screen.getByRole("dialog", { name: applicant.name }) };
}

const stored = () => readBoard(() => [])[0] as Applicant;
const noteItems = (drawer: HTMLElement) =>
  Array.from(drawer.querySelectorAll<HTMLElement>(".note-list > li"));

async function deleteAt(user: User, drawer: HTMLElement, index: number) {
  await user.click(within(noteItems(drawer)[index]!).getByRole("button", { name: "Delete note" }));
}

describe("Undo deleting an applicant note (APP-35)", () => {
  it.each([
    { name: "first", list: notes, index: 0 },
    { name: "middle", list: notes, index: 1 },
    { name: "only", list: [notes[0]!], index: 0 },
  ])("restores the $name note", async ({ list, index }) => {
    const { user, drawer } = await open(make([...list]));
    await deleteAt(user, drawer, index);
    expect(within(drawer).getByText("Note deleted.")).toBeInTheDocument();
    const undo = within(drawer).getByRole("button", { name: "Undo" });
    expect(undo).toHaveFocus();
    expect(stored().notes).toHaveLength(list.length - 1);

    await user.click(undo);
    expect(stored().notes).toEqual(list);
    expect(within(drawer).queryByText("Note deleted.")).toBeNull();
    expect(within(drawer).getByText("Note restored.")).toHaveAttribute("aria-live", "polite");
    expect(within(noteItems(drawer)[index]!).getByRole("button", { name: "Edit" })).toHaveFocus();
    expect(applicantMarkdown(stored(), "en", STRINGS.en)).toContain(list[index]!.body);
    expect(matchesFilters(stored(), { ...DEFAULT_FILTERS, query: list[index]!.body })).toBe(true);
  });

  it("keeps later changes and an open edit draft, and persists after reload", async () => {
    const applicant = make();
    const { user, view, drawer } = await open(applicant);
    await deleteAt(user, drawer, 0);
    const rating = applicant.rating === 5 ? 4 : 5;
    await user.selectOptions(within(drawer).getByRole("combobox"), String(rating));
    await user.type(within(drawer).getByLabelText("Write a note"), "Added note.");
    await user.click(within(drawer).getByRole("button", { name: "Add note" }));

    await user.click(within(noteItems(drawer)[0]!).getByRole("button", { name: "Edit" }));
    await user.clear(within(drawer).getByLabelText("Edit note"));
    await user.type(within(drawer).getByLabelText("Edit note"), "Edited second note.");
    await user.click(within(drawer).getByRole("button", { name: STRINGS.en.saveNote }));

    await user.click(within(noteItems(drawer)[1]!).getByRole("button", { name: "Edit" }));
    await user.type(within(drawer).getByLabelText("Edit note"), " Unsaved draft");

    await user.click(within(drawer).getByRole("button", { name: "Undo" }));
    expect(within(drawer).getByLabelText("Edit note")).toHaveValue("Third note. Unsaved draft");
    const after = stored();
    expect(after.rating).toBe(rating);
    expect(after.notes.map((n) => n.body)).toEqual([
      "First note.",
      "Edited second note.",
      "Third note.",
      "Added note.",
    ]);
    expect(after.notes[0]).toEqual(notes[0]);

    view.unmount();
    render(<App />);
    await user.click(screen.getByRole("button", { name: STRINGS.en.viewProfile(applicant.name) }));
    const reopened = screen.getByRole("dialog", { name: applicant.name });
    expect(within(reopened).getByText("First note.")).toBeInTheDocument();
    expect(within(reopened).queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("restores an added note even when another new note is added afterwards", async () => {
    const { user, drawer } = await open(make([]));
    const add = async (text: string) => {
      await user.type(within(drawer).getByLabelText("Write a note"), text);
      await user.click(within(drawer).getByRole("button", { name: "Add note" }));
    };
    await add("Original added note.");
    const original = stored().notes[0]!;
    await deleteAt(user, drawer, 0);
    await add("Another added note.");
    await user.click(within(drawer).getByRole("button", { name: "Undo" }));
    expect(stored().notes.map((n) => n.body)).toEqual([
      "Original added note.",
      "Another added note.",
    ]);
    expect(stored().notes[0]).toEqual(original);
    expect(new Set(stored().notes.map((n) => n.id)).size).toBe(2);
  });

  it("offers only the most recently deleted note", async () => {
    const { user, drawer } = await open(make());
    await deleteAt(user, drawer, 0);
    await deleteAt(user, drawer, 1);
    expect(within(drawer).getAllByRole("button", { name: "Undo" })).toHaveLength(1);
    await user.click(within(drawer).getByRole("button", { name: "Undo" }));
    expect(stored().notes).toEqual([notes[1], notes[2]]);
  });

  it("forgets the undo offer when the drawer closes or the app reloads", async () => {
    const applicant = make();
    const { user, view, drawer } = await open(applicant);
    await deleteAt(user, drawer, 0);
    await user.click(within(drawer).getByRole("button", { name: STRINGS.en.closeDrawer }));
    await user.click(screen.getByRole("button", { name: STRINGS.en.viewProfile(applicant.name) }));
    let reopened = screen.getByRole("dialog", { name: applicant.name });
    expect(within(reopened).queryByRole("button", { name: "Undo" })).toBeNull();
    await deleteAt(user, reopened, 0);
    view.unmount();

    render(<App />);
    await user.click(screen.getByRole("button", { name: STRINGS.en.viewProfile(applicant.name) }));
    reopened = screen.getByRole("dialog", { name: applicant.name });
    expect(within(reopened).queryByRole("button", { name: "Undo" })).toBeNull();
    expect(stored().notes).toEqual([notes[2]]);
  });

  it("shows no notice when deleting fails", async () => {
    failure.remove = true;
    const { user, drawer } = await open(make());
    await deleteAt(user, drawer, 0);
    expect(within(drawer).queryByText("Note deleted.")).toBeNull();
    expect(within(drawer).queryByRole("button", { name: "Undo" })).toBeNull();
    expect(noteItems(drawer)).toHaveLength(3);
  });

  it("uses German labels", async () => {
    localStorage.setItem("applicant-pipeline.v1.locale", JSON.stringify("de"));
    const { user, drawer } = await open(make(), "de");
    await user.click(within(drawer).getAllByRole("button", { name: "Notiz löschen" })[0]!);
    expect(within(drawer).getByText("Notiz gelöscht.")).toBeInTheDocument();
    await user.click(within(drawer).getByRole("button", { name: "Rückgängig" }));
    expect(within(drawer).getByText("Notiz wiederhergestellt.")).toBeInTheDocument();
  });

  it("appends when the list is shorter and does not duplicate an existing id", () => {
    const applicant = make([notes[0]!]);
    expect(restoreNote(applicant, notes[2]!, 2).notes).toEqual([notes[0], notes[2]]);
    expect(restoreNote(applicant, notes[0]!, 0)).toBe(applicant);
  });
});
