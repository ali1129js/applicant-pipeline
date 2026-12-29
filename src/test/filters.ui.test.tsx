import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import { DEMO_TODAY } from "../lib/demo";
import { serializeFilters } from "../lib/filters";
import { STRINGS } from "../lib/i18n";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });
const sample = seed[0];
if (!sample) throw new Error("empty seed");

describe("search, filters and URL", () => {
  it("filters the board by name and writes the query to the URL", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    await user.type(screen.getByRole("searchbox", { name: STRINGS.en.search }), sample.name);
    expect(screen.getByRole("heading", { name: sample.name })).toBeInTheDocument();
    const hidden = seed.find((row) => !row.name.includes(sample.name.split(" ")[0] ?? ""));
    if (hidden) {
      expect(screen.queryByRole("heading", { name: hidden.name })).not.toBeInTheDocument();
    }
    expect(window.location.search).toBe(
      serializeFilters({
        query: sample.name,
        roleId: "all",
        rating: "all",
        waiting: "all",
        sort: "name",
      }),
    );
  });

  it("reads filters from the URL on load", () => {
    window.history.replaceState(null, "", `/?role=${sample.roleId}&sort=rating`);
    render(<App initialApplicants={seed} />);
    expect(screen.getByRole("combobox", { name: STRINGS.en.filterRole })).toHaveValue(
      sample.roleId,
    );
    for (const row of seed) {
      const card = screen.queryByRole("heading", { name: row.name });
      if (row.roleId === sample.roleId) expect(card).toBeInTheDocument();
      else expect(card).not.toBeInTheDocument();
    }
    const column = screen
      .getByTestId("board")
      .querySelector(`[data-stage="${sample.stage}"]`) as HTMLElement;
    const names = within(column)
      .getAllByRole("heading", { level: 4 })
      .map((node) => node.textContent);
    const expected = seed
      .filter((row) => row.stage === sample.stage && row.roleId === sample.roleId)
      .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name))
      .map((row) => row.name);
    expect(names).toEqual(expected);
  });
});

describe("clear filters (APP-25)", () => {
  it("shows no Clear filters button when no filter is active", () => {
    render(<App initialApplicants={seed} />);
    expect(
      screen.queryByRole("button", { name: new RegExp(STRINGS.en.clearFilters) }),
    ).not.toBeInTheDocument();
  });

  it("counts each active control in the badge", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    await user.type(screen.getByRole("searchbox", { name: STRINGS.en.search }), "a");
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.filterRole }),
      sample.roleId,
    );
    await user.selectOptions(screen.getByRole("combobox", { name: STRINGS.en.filterRating }), "4");
    await user.selectOptions(screen.getByRole("combobox", { name: STRINGS.en.sortBy }), "days");
    const button = screen.getByRole("button", { name: new RegExp(STRINGS.en.clearFilters) });
    expect(within(button).getByLabelText(STRINGS.en.activeFilters(4))).toHaveTextContent("4");
  });

  it("resets search, role, rating and sort and clears the URL", async () => {
    const user = userEvent.setup();
    window.history.replaceState(
      null,
      "",
      `/?q=${encodeURIComponent(sample.name)}&role=${sample.roleId}&rating=3&sort=rating`,
    );
    render(<App initialApplicants={seed} />);
    await user.click(screen.getByRole("button", { name: new RegExp(STRINGS.en.clearFilters) }));
    expect(screen.getByRole("searchbox", { name: STRINGS.en.search })).toHaveValue("");
    expect(screen.getByRole("combobox", { name: STRINGS.en.filterRole })).toHaveValue("all");
    expect(screen.getByRole("combobox", { name: STRINGS.en.filterRating })).toHaveValue("all");
    expect(screen.getByRole("combobox", { name: STRINGS.en.sortBy })).toHaveValue("name");
    expect(window.location.search).toBe("");
    for (const row of seed) {
      expect(screen.getByRole("heading", { name: row.name })).toBeInTheDocument();
    }
    expect(
      screen.queryByRole("button", { name: new RegExp(STRINGS.en.clearFilters) }),
    ).not.toBeInTheDocument();
  });

  it("uses the German label after switching language", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/?sort=days");
    render(<App initialApplicants={seed} />);
    await user.click(screen.getByRole("button", { name: STRINGS.en.localeDe }));
    const button = screen.getByRole("button", { name: new RegExp(STRINGS.de.clearFilters) });
    expect(within(button).getByLabelText(STRINGS.de.activeFilters(1))).toHaveTextContent("1");
  });
});
