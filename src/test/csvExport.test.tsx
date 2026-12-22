import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import type { Applicant } from "../domain/schemas";
import { applicantsToCsv, escapeCsvCell } from "../lib/csvExport";
import { DEMO_TODAY } from "../lib/demo";
import { STRINGS } from "../lib/i18n";

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("CSV export helpers (APP-18)", () => {
  it("escapes commas, quotes, and newlines per RFC 4180", () => {
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell("a,b")).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
  });

  it("neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR)", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+1234")).toBe("'+1234");
    expect(escapeCsvCell("-cmd")).toBe("'-cmd");
    expect(escapeCsvCell("@evil")).toBe("'@evil");
    expect(escapeCsvCell("=1+1,2")).toBe(`"'=1+1,2"`);
  });

  it("serializes applicants with EN and DE headers and localized labels", () => {
    const sample = generateApplicants({ referenceDate: DEMO_TODAY }).slice(0, 2);
    const csvEn = applicantsToCsv(sample, STRINGS.en, DEMO_TODAY);
    const csvDe = applicantsToCsv(sample, STRINGS.de, DEMO_TODAY);

    const enLines = csvEn.split("\r\n");
    const deLines = csvDe.split("\r\n");
    expect(enLines).toHaveLength(3);
    expect(deLines).toHaveLength(3);
    expect(enLines[0]).toBe(
      "Name,Email,Role,Stage,Rating,Days in stage,Applied,Notes,Rejection reason",
    );
    expect(deLines[0]).toBe(
      "Name,E-Mail,Rolle,Stufe,Bewertung,Tage in der Stufe,Eingegangen,Notizen,Ablehnungsgrund",
    );
    expect(enLines[1]).toContain(sample[0]!.name);
    expect(deLines[1]).toContain(STRINGS.de.roleLabel[sample[0]!.roleId]);
  });

  it("neutralizes formula-like applicant names and notes in exported rows", () => {
    const base = generateApplicants({ referenceDate: DEMO_TODAY })[0]!;
    const risky: Applicant = {
      ...base,
      name: '=HYPERLINK("http://x")',
      notes: [{ id: "n1", body: "+1+1, risky", createdAt: base.appliedAt }],
    };
    const csv = applicantsToCsv([risky], STRINGS.en, DEMO_TODAY);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).toContain(`"'+1+1, risky"`);
  });
});

describe("CSV export UI (APP-18)", () => {
  it("exports only the currently filtered applicants and shows EN/DE labels", async () => {
    const user = userEvent.setup();
    const seeded = generateApplicants({ referenceDate: DEMO_TODAY });
    const target = seeded[0]!;

    let capturedBlob: Blob | null = null;
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockImplementation((obj) => {
      capturedBlob = obj as Blob;
      return "blob:csv-test";
    });
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<App now={DEMO_TODAY} initialApplicants={seeded} />);

    // Filter down to a single applicant by exact name
    const search = screen.getByPlaceholderText(STRINGS.en.searchPlaceholder);
    await user.type(search, target.name);

    await user.click(screen.getByRole("button", { name: STRINGS.en.exportCsv }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchorClick).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:csv-test");
    expect(screen.getByRole("status")).toHaveTextContent("Exported 1 applicant to CSV.");

    expect(capturedBlob).not.toBeNull();
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => reject(reader.error ?? new Error("Could not read blob"));
      reader.readAsText(capturedBlob!);
    });
    const rows = text.replace(/^\uFEFF/, "").split("\r\n");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain(target.name);
    expect(rows[1]).toContain(target.email);

    // Switch to DE and verify localized button and status
    await user.click(screen.getByRole("button", { name: STRINGS.en.localeDe }));
    await user.click(screen.getByRole("button", { name: STRINGS.de.exportCsv }));
    expect(screen.getByRole("status")).toHaveTextContent("1 Bewerbung als CSV exportiert.");
  });
});
