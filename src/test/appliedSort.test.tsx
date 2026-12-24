import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import { DEMO_TODAY } from "../lib/demo";
import {
  DEFAULT_FILTERS,
  SORTS,
  parseFilters,
  serializeFilters,
  sortApplicants,
} from "../lib/filters";
import { STRINGS } from "../lib/i18n";

const all = generateApplicants({ referenceDate: DEMO_TODAY });

describe("Applied date (newest first) sort (APP-27)", () => {
  it("is a known sort key that round-trips through the URL", () => {
    expect(SORTS).toContain("applied");
    expect(parseFilters("?sort=applied").sort).toBe("applied");
    expect(serializeFilters({ ...DEFAULT_FILTERS, sort: "applied" })).toBe("?sort=applied");
  });

  it("orders applicants by appliedAt, newest first", () => {
    const sorted = sortApplicants(all, "applied", DEMO_TODAY);
    expect(sorted).toHaveLength(all.length);
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const current = sorted[i];
      if (!prev || !current) throw new Error("sort result gap");
      expect(prev.appliedAt >= current.appliedAt).toBe(true);
    }
    expect(all.length).toBeGreaterThan(1);
  });

  it("does not change the input array", () => {
    const before = all.map((row) => row.id);
    sortApplicants(all, "applied", DEMO_TODAY);
    expect(all.map((row) => row.id)).toEqual(before);
  });

  it("labels the option in English and German", () => {
    expect(STRINGS.en.sortApplied).toBe("Applied date (newest first)");
    expect(STRINGS.de.sortApplied).toBe("Bewerbungsdatum (neueste zuerst)");
  });

  it("offers the option in the Sort select", () => {
    render(<App />);
    const option = screen.getByRole("option", { name: "Applied date (newest first)" });
    expect(option).toHaveValue("applied");
  });
});
