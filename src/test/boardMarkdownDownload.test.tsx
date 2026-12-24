import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import {
  boardMarkdownFileName,
  boardSummaryMarkdown,
  downloadBoardMarkdown,
} from "../lib/boardMarkdown";
import { DEMO_TODAY } from "../lib/demo";
import { DEFAULT_FILTERS } from "../lib/filters";
import { STRINGS } from "../lib/i18n";

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

const seeded = () => generateApplicants({ referenceDate: DEMO_TODAY });

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error ?? new Error("Could not read blob"));
    reader.readAsText(blob);
  });
}

/** Captures the blob, file name and click of one download. */
function captureDownload() {
  let blob: Blob | null = null;
  let fileName = "";
  const createObjectURL = vi.spyOn(URL, "createObjectURL").mockImplementation((obj) => {
    blob = obj as Blob;
    return "blob:md-test";
  });
  const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    fileName = this.download;
  });
  return {
    createObjectURL,
    revokeObjectURL,
    click,
    get blob() {
      return blob;
    },
    get fileName() {
      return fileName;
    },
  };
}

describe("downloadBoardMarkdown (APP-26)", () => {
  it("builds a dated .md file name", () => {
    expect(boardMarkdownFileName(DEMO_TODAY)).toBe(
      `applicant-pipeline-summary-${DEMO_TODAY.toISOString().slice(0, 10)}.md`,
    );
  });

  it("downloads the same Markdown as the copy action and cleans up the object URL", async () => {
    const cap = captureDownload();
    const all = seeded();
    downloadBoardMarkdown(all, DEFAULT_FILTERS, STRINGS.en, DEMO_TODAY);
    expect(cap.createObjectURL).toHaveBeenCalledTimes(1);
    expect(cap.click).toHaveBeenCalledTimes(1);
    expect(cap.revokeObjectURL).toHaveBeenCalledWith("blob:md-test");
    expect(cap.fileName).toBe(boardMarkdownFileName(DEMO_TODAY));
    expect(cap.blob).not.toBeNull();
    expect((cap.blob as unknown as Blob).type).toBe("text/markdown;charset=utf-8");
    expect(await readBlob(cap.blob as unknown as Blob)).toBe(
      boardSummaryMarkdown(all, DEFAULT_FILTERS, STRINGS.en, DEMO_TODAY),
    );
    expect(document.querySelector("a[download]")).toBeNull();
  });
});

describe("Download .md UI (APP-26)", () => {
  it("downloads the filtered summary and announces it in EN and DE", async () => {
    const user = userEvent.setup();
    const all = seeded();
    const target = all[0]!;
    const cap = captureDownload();
    render(<App now={DEMO_TODAY} initialApplicants={all} />);

    await user.type(screen.getByPlaceholderText(STRINGS.en.searchPlaceholder), target.name);
    await user.click(screen.getByRole("button", { name: STRINGS.en.downloadSummary }));

    expect(cap.click).toHaveBeenCalledTimes(1);
    const text = await readBlob(cap.blob as unknown as Blob);
    expect(text).toContain("## Filtered applicants (1)");
    expect(text).toContain(target.name);
    expect(await screen.findByRole("status")).toHaveTextContent(STRINGS.en.downloadSummarySuccess);

    await user.click(screen.getByRole("button", { name: STRINGS.en.localeDe }));
    await user.click(screen.getByRole("button", { name: STRINGS.de.downloadSummary }));
    expect(cap.click).toHaveBeenCalledTimes(2);
    expect(await readBlob(cap.blob as unknown as Blob)).toContain("# Board-Zusammenfassung");
    expect(await screen.findByRole("status")).toHaveTextContent(STRINGS.de.downloadSummarySuccess);
  });
});
