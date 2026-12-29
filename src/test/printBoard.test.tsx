import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toolbar } from "../components/Toolbar";
import { STRINGS } from "../lib/i18n";

const defaultFilters = {
  query: "",
  roleId: "all" as const,
  rating: "all" as const,
  waiting: "all" as const,
  sort: "name" as const,
};

describe("APP-20 print board view", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Print board button in EN and calls window.print", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<Toolbar filters={defaultFilters} onChange={() => {}} strings={STRINGS.en} />);
    fireEvent.click(screen.getByRole("button", { name: "Print board" }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("renders Board drucken button in DE and calls window.print", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<Toolbar filters={defaultFilters} onChange={() => {}} strings={STRINGS.de} />);
    fireEvent.click(screen.getByRole("button", { name: "Board drucken" }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("includes @media print rules in index.css and gloss.css", () => {
    const indexCss = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    const glossCss = readFileSync(resolve(process.cwd(), "src/styles/gloss.css"), "utf8");
    expect(indexCss).toContain("@media print");
    expect(glossCss).toContain("@media print");
  });
});
