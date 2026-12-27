import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import type { Applicant } from "../domain/schemas";
import { generateApplicants } from "../domain/seed";
import { DEMO_TODAY } from "../lib/demo";
import {
  DEFAULT_FILTERS,
  type BoardFilters,
  matchesFilters,
  parseFilters,
  serializeFilters,
} from "../lib/filters";
import { STRINGS } from "../lib/i18n";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });
const base = seed[0]!;
const other = seed[1]!;

const person: Applicant = {
  ...base,
  name: "Zora Quill",
  email: "zora.unique@example.org",
  notes: [
    { id: "n1", body: "Available in March (remote)", createdAt: base.appliedAt },
    { id: "n2", body: "Second note", createdAt: base.appliedAt },
  ],
};
const second: Applicant = { ...other, name: "Ben Other", email: "ben@example.net", notes: [] };

const find = (query: string, a: Applicant = person) =>
  matchesFilters(a, { ...DEFAULT_FILTERS, query });

describe("search by name, email and notes (APP-34)", () => {
  it("matches name, email and notes, ignoring case and surrounding spaces", () => {
    expect(find("  ZORA ")).toBe(true);
    expect(find("UNIQUE@example")).toBe(true);
    expect(find("available IN march")).toBe(true);
    expect(find("second note")).toBe(true);
    expect(find("   ")).toBe(true);
    expect(find("nothing like this")).toBe(false);
  });

  it("matches literally and never across two fields", () => {
    expect(find("(remote)")).toBe(true);
    expect(find(".*")).toBe(false);
    expect(find("[")).toBe(false);
    expect(find("Quillzora")).toBe(false);
    expect(find("(remote)Second")).toBe(false);
  });

  it("combines with role and rating filters and keeps the URL query", () => {
    const filters: BoardFilters = {
      ...DEFAULT_FILTERS,
      query: "march",
      roleId: person.roleId,
      rating: person.rating as BoardFilters["rating"],
    };
    expect(matchesFilters(person, filters)).toBe(true);
    expect(
      matchesFilters(person, {
        ...filters,
        rating: person.rating === 1 ? (2 as const) : (1 as const),
      }),
    ).toBe(false);
    const role = person.roleId === "frontend-engineer" ? "backend-engineer" : "frontend-engineer";
    expect(matchesFilters(person, { ...filters, roleId: role })).toBe(false);
    expect(parseFilters(serializeFilters(filters)).query).toBe("march");
  });

  it("reflects edited and deleted notes", () => {
    expect(find("june", { ...person, notes: [{ ...person.notes[0]!, body: "June" }] })).toBe(true);
    expect(find("march", { ...person, notes: [] })).toBe(false);
  });

  it("finds an applicant by email or note on the board", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={[person, second]} />);
    const search = screen.getByPlaceholderText("Search by name, email or notes");
    await user.type(search, "zora.unique@");
    expect(screen.getByRole("heading", { name: person.name })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: second.name })).not.toBeInTheDocument();
    await user.clear(search);
    await user.type(search, "available in march");
    expect(screen.getByRole("heading", { name: person.name })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: second.name })).not.toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("q")).toBe("available in march");
    expect(STRINGS.de.searchPlaceholder).toBe("Nach Name, E-Mail oder Notizen suchen");
  });
});
