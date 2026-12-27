import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import { DEMO_TODAY } from "../lib/demo";
import {
  DEFAULT_FILTERS,
  activeFilterCount,
  parseFilters,
  serializeFilters,
  sortApplicants,
} from "../lib/filters";
import { STRINGS } from "../lib/i18n";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });
const base = seed[0];
if (!base) throw new Error("empty seed");

const rows = [
  { ...base, id: "new", name: "Aaron New", appliedAt: "2026-11-03T08:00:00.000Z" },
  { ...base, id: "z", name: "Zoe Old", appliedAt: "2026-10-01T08:00:00.000Z" },
  { ...base, id: "middle", name: "Mia Middle", appliedAt: "2026-10-15T08:00:00.000Z" },
  { ...base, id: "a", name: "Anna Old", appliedAt: "2026-10-01T08:00:00.000Z" },
];

function boardNames(): (string | null)[] {
  const column = screen
    .getByTestId("board")
    .querySelector(`[data-stage="${base!.stage}"]`) as HTMLElement;
  return within(column)
    .getAllByRole("heading", { level: 4 })
    .map((node) => node.textContent);
}

describe("Applied date (oldest first) sort (APP-33)", () => {
  it("orders by appliedAt ascending and breaks ties by name", () => {
    const before = rows.map((row) => row.id);
    expect(sortApplicants(rows, "applied-oldest", DEMO_TODAY).map((row) => row.name)).toEqual([
      "Anna Old",
      "Zoe Old",
      "Mia Middle",
      "Aaron New",
    ]);
    expect(rows.map((row) => row.id)).toEqual(before);
  });

  it("round-trips through the URL and counts as an active filter", () => {
    const filters = { ...DEFAULT_FILTERS, sort: "applied-oldest" as const, query: "Old" };
    const url = serializeFilters(filters);
    expect(new URLSearchParams(url).get("sort")).toBe("applied-oldest");
    expect(parseFilters(url)).toEqual(filters);
    expect(activeFilterCount({ ...DEFAULT_FILTERS, sort: "applied-oldest" })).toBe(1);
  });

  it("writes the choice to the URL, restores it and clears it", async () => {
    const user = userEvent.setup();
    const first = render(<App initialApplicants={rows} />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.sortBy }),
      screen.getByRole("option", { name: "Applied date (oldest first)" }),
    );
    expect(window.location.search).toBe("?sort=applied-oldest");
    const expected = ["Anna Old", "Zoe Old", "Mia Middle", "Aaron New"];
    expect(boardNames()).toEqual(expected);
    first.unmount();

    render(<App initialApplicants={rows} />);
    expect(screen.getByRole("combobox", { name: STRINGS.en.sortBy })).toHaveValue("applied-oldest");
    expect(boardNames()).toEqual(expected);
    const clear = screen.getByRole("button", { name: new RegExp(STRINGS.en.clearFilters) });
    expect(within(clear).getByLabelText(STRINGS.en.activeFilters(1))).toHaveTextContent("1");
    await user.click(clear);
    expect(screen.getByRole("combobox", { name: STRINGS.en.sortBy })).toHaveValue("name");
    expect(window.location.search).toBe("");
  });

  it("shows the German label", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={rows} />);
    await user.click(screen.getByRole("button", { name: STRINGS.en.localeDe }));
    expect(screen.getByRole("option", { name: "Bewerbungsdatum (älteste zuerst)" })).toHaveValue(
      "applied-oldest",
    );
  });
});
