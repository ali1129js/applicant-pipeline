import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import { STAGES, type Applicant, type Stage } from "../domain/schemas";
import { boardSummaryMarkdown } from "../lib/boardMarkdown";
import { DEMO_TODAY } from "../lib/demo";
import {
  DEFAULT_FILTERS,
  activeFilterCount,
  clearFilters,
  matchesFilters,
  parseFilters,
  serializeFilters,
  visibleInStage,
  type BoardFilters,
} from "../lib/filters";
import { STRINGS } from "../lib/i18n";

const base = generateApplicants({ referenceDate: DEMO_TODAY })[0]!;
const DAY = 86_400_000;
const NOW = new Date("2026-03-29T12:00:00.000Z");

function person(
  name: string,
  days: number,
  stage: Stage = "applied",
  extra: Partial<Applicant> = {},
  now: Date = NOW,
): Applicant {
  const at = new Date(now.getTime() - days * DAY).toISOString();
  return {
    ...base,
    id: name,
    name,
    email: "person@example.com",
    roleId: "frontend-engineer",
    rating: 4,
    notes: [],
    stage,
    appliedAt: at,
    stageEnteredAt: at,
    history: [{ stage, enteredAt: at }],
    ...(stage === "rejected" ? { rejectionReason: "Not a fit" } : {}),
    ...extra,
  };
}

const filters = (
  waiting: BoardFilters["waiting"],
  extra: Partial<BoardFilters> = {},
): BoardFilters => ({
  ...DEFAULT_FILTERS,
  waiting,
  ...extra,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("time in stage filter (APP-36)", () => {
  it.each([7, 14] as const)(
    "includes exactly %i full days and excludes anything shorter",
    (days) => {
      const f = filters(days);
      expect(matchesFilters(person("Edge", days), f, NOW)).toBe(true);
      expect(matchesFilters(person("Longer", days + 1), f, NOW)).toBe(true);
      expect(matchesFilters(person("Short", days - 1 / DAY), f, NOW)).toBe(false);
      expect(matchesFilters(person("Before", days - 1), f, NOW)).toBe(false);
    },
  );

  it("keeps only active stages and shows every stage with All", () => {
    for (const stage of STAGES) {
      const row = person("Stage", 30, stage);
      const active = stage !== "hired" && stage !== "rejected";
      expect(matchesFilters(row, filters(7), NOW)).toBe(active);
      expect(matchesFilters(row, filters(14), NOW)).toBe(active);
      expect(matchesFilters(row, DEFAULT_FILTERS, NOW)).toBe(true);
    }
  });

  it("reads and writes only valid URL values", () => {
    expect(parseFilters("").waiting).toBe("all");
    expect(serializeFilters(DEFAULT_FILTERS)).toBe("");
    for (const days of [7, 14] as const) {
      expect(serializeFilters(filters(days))).toBe(`?waiting=${days}`);
      expect(parseFilters(`?waiting=${days}`)).toEqual(filters(days));
    }
    for (const raw of ["", "0", "3", "8", "07", "7.0", "14days", "all", "-7"]) {
      expect(parseFilters(`?waiting=${raw}`).waiting).toBe("all");
    }
    expect(activeFilterCount(filters(7))).toBe(1);
    expect(activeFilterCount(filters(14))).toBe(1);
    expect(clearFilters().waiting).toBe("all");
  });

  it("uses the supplied time in columns and the Markdown summary", () => {
    const rows = [person("Recent", 6), person("Waiting", 8), person("Closed", 40, "hired")];
    const f = filters(7);
    expect(visibleInStage(rows, "applied", f, NOW).map((r) => r.name)).toEqual(["Waiting"]);
    const md = boardSummaryMarkdown(rows, f, STRINGS.en, NOW);
    expect(md).toContain("Waiting");
    expect(md).not.toContain("Recent");
    expect(md).not.toContain("Closed");
    const later = new Date(NOW.getTime() + DAY);
    expect(boardSummaryMarkdown(rows, f, STRINGS.en, later)).toContain("Recent");
  });
});

const ui = [
  person("Anna Recent", 2, "applied", {}, DEMO_TODAY),
  person("Ben Week", 8, "applied", { rating: 3 }, DEMO_TODAY),
  person("Cora Longer", 20, "applied", { rating: 5 }, DEMO_TODAY),
  person("Dora Week", 9, "interview", {}, DEMO_TODAY),
  person("Emil Other role", 10, "applied", { roleId: "backend-engineer" }, DEMO_TODAY),
  person("Finn Hired", 30, "hired", {}, DEMO_TODAY),
  person("Gina Rejected", 30, "rejected", {}, DEMO_TODAY),
];

function shown(): string[] {
  return within(screen.getByTestId("board"))
    .queryAllByRole("heading", { level: 4 })
    .map((node) => node.textContent ?? "");
}

const select = () => screen.getByRole("combobox", { name: "Time in stage" });
const clear = () => screen.getByRole("button", { name: new RegExp(STRINGS.en.clearFilters) });

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error ?? new Error("Could not read blob"));
    reader.readAsText(blob);
  });
}

describe("time in stage toolbar (APP-36)", () => {
  it("starts with All, between rating and sort, and is available in German", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={ui} />);
    expect(select()).toHaveValue("all");
    expect(
      within(screen.getByRole("search"))
        .getAllByRole("combobox")
        .map((node) => node.closest("label")?.querySelector("span")?.textContent)
        .filter(Boolean),
    ).toEqual(["Role", "Rating", "Time in stage", "Sort"]);
    expect(shown()).toHaveLength(ui.length);

    await user.click(screen.getByRole("button", { name: STRINGS.en.localeDe }));
    const german = screen.getByRole("combobox", { name: "Zeit in der Phase" });
    expect(
      within(german)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Alle", "Ab 7 Tagen", "Ab 14 Tagen"]);
  });

  it("combines with other filters, keeps the sort and exports the same people", async () => {
    const user = userEvent.setup();
    let blob: Blob | null = null;
    vi.spyOn(URL, "createObjectURL").mockImplementation((obj) => {
      blob = obj as Blob;
      return "blob:test";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<App initialApplicants={ui} />);
    await user.selectOptions(screen.getByRole("combobox", { name: STRINGS.en.sortBy }), "rating");
    await user.selectOptions(select(), "7");
    expect(shown()).toEqual(["Cora Longer", "Emil Other role", "Ben Week", "Dora Week"]);
    expect(new URLSearchParams(window.location.search).get("waiting")).toBe("7");
    expect(screen.getByRole("combobox", { name: STRINGS.en.sortBy })).toHaveValue("rating");

    const applied = screen
      .getByTestId("board")
      .querySelector('[data-stage="applied"]') as HTMLElement;
    expect(applied.querySelector(".column-count")).toHaveTextContent("(3)");

    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.filterRole }),
      "frontend-engineer",
    );
    expect(shown()).toEqual(["Cora Longer", "Ben Week", "Dora Week"]);
    await user.type(screen.getByRole("searchbox", { name: STRINGS.en.search }), "Week");
    expect(shown()).toEqual(["Ben Week", "Dora Week"]);
    await user.selectOptions(screen.getByRole("combobox", { name: STRINGS.en.filterRating }), "3");
    expect(shown()).toEqual(["Ben Week"]);
    expect(within(clear()).getByLabelText(STRINGS.en.activeFilters(5))).toHaveTextContent("5");

    await user.click(screen.getByRole("button", { name: STRINGS.en.exportCsv }));
    expect(blob).not.toBeNull();
    const csv = await readBlob(blob!);
    expect(csv).toContain("Ben Week");
    for (const row of ui.filter((r) => r.name !== "Ben Week")) expect(csv).not.toContain(row.name);

    await user.click(clear());
    expect(select()).toHaveValue("all");
    expect(window.location.search).toBe("");
    expect(shown()).toHaveLength(ui.length);

    await user.selectOptions(select(), "14");
    expect(shown()).toEqual(["Cora Longer"]);
    await user.selectOptions(select(), "all");
    expect(window.location.search).toBe("");
  });

  it("restores the filter after a reload from the URL", async () => {
    const user = userEvent.setup();
    const first = render(<App initialApplicants={ui} />);
    await user.selectOptions(select(), "14");
    const url = window.location.search;
    first.unmount();

    window.history.replaceState(null, "", `/${url}`);
    const second = render(<App initialApplicants={ui} />);
    expect(select()).toHaveValue("14");
    expect(shown()).toEqual(["Cora Longer"]);
    expect(within(clear()).getByLabelText(STRINGS.en.activeFilters(1))).toHaveTextContent("1");
    second.unmount();

    window.history.replaceState(null, "", "/?waiting=3");
    render(<App initialApplicants={ui} />);
    expect(select()).toHaveValue("all");
    expect(shown()).toHaveLength(ui.length);
  });

  it("hides a moved applicant and shows it again after Undo", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/?waiting=7");
    render(<App initialApplicants={ui} />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo("Ben Week") }),
      "screening",
    );
    expect(shown()).not.toContain("Ben Week");
    await user.click(screen.getByRole("button", { name: STRINGS.en.undoMove }));
    const applied = screen
      .getByTestId("board")
      .querySelector('[data-stage="applied"]') as HTMLElement;
    expect(within(applied).getByRole("heading", { name: "Ben Week" })).toBeInTheDocument();
  });
});
