import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DetailDrawer } from "../components/DetailDrawer";
import type { Applicant } from "../domain/schemas";
import { applicantMarkdown, applicantMarkdownFileName } from "../lib/applicantMarkdown";
import { STRINGS } from "../lib/i18n";

const baseApplicant: Applicant = {
  interviews: [],
  id: "app-1",
  name: "Maya Lin",
  email: "maya@example.com",
  roleId: "frontend-engineer",
  stage: "interview",
  rating: 4,
  appliedAt: "2026-10-10T09:00:00.000Z",
  stageEnteredAt: "2026-10-12T09:00:00.000Z",
  notes: [],
  history: [{ stage: "applied", enteredAt: "2026-10-10T09:00:00.000Z" }],
};

const fullApplicant: Applicant = {
  ...baseApplicant,
  stage: "rejected",
  rejectionReason: "Role filled internally",
  notes: [
    { id: "n1", body: "Strong portfolio", createdAt: "2026-10-11T09:00:00.000Z" },
    { id: "n2", body: "Call back | later", createdAt: "2026-10-13T09:00:00.000Z" },
  ],
};

const noop = () => {};

function renderDrawer(applicant: Applicant, locale: "en" | "de") {
  render(
    <DetailDrawer
      applicant={applicant}
      locale={locale}
      strings={STRINGS[locale]}
      onClose={noop}
      onAddNote={noop}
      onDeleteNote={noop}
      onSetRating={noop}
    />,
  );
}

describe("APP-30 applicantMarkdown", () => {
  it("formats the applicant in EN with the name as heading", () => {
    const md = applicantMarkdown(fullApplicant, "en", STRINGS.en);
    const lines = md.split("\n");
    expect(lines[0]).toBe("# Maya Lin");
    expect(md).toContain("- **Email:** maya@example.com");
    expect(md).toContain("- **Role:** Frontend Engineer");
    expect(md).toContain("- **Stage:** Rejected");
    expect(md).toContain("- **Rating:** Rating 4 of 5");
    expect(md).toContain("- **Applied:** 10 Oct 2026");
    expect(md).toContain("- **Rejection reason:** Role filled internally");
    expect(md).toContain("## Notes");
    expect(md).toContain("- Strong portfolio (11 Oct 2026)");
    expect(md).toContain("- Call back \\| later (13 Oct 2026)");
    expect(md.endsWith("\n")).toBe(true);
  });

  it("formats the applicant in DE", () => {
    const md = applicantMarkdown(fullApplicant, "de", STRINGS.de);
    expect(md.split("\n")[0]).toBe("# Maya Lin");
    expect(md).toContain("- **E-Mail:** maya@example.com");
    expect(md).toContain("- **Rolle:** ");
    expect(md).toContain("- **Ablehnungsgrund:** Role filled internally");
    expect(md).toContain("## Notizen");
    expect(md).toContain("- Strong portfolio (11. Okt. 2026)");
  });

  it("leaves out the rejection reason and notes when there are none", () => {
    const md = applicantMarkdown(baseApplicant, "en", STRINGS.en);
    expect(md).not.toContain("Rejection reason");
    expect(md).not.toContain("## Notes");
    expect(md).toContain("- **Stage:** Interview");
  });

  it("names the file applicant-{id}.md", () => {
    expect(applicantMarkdownFileName(baseApplicant)).toBe("applicant-app-1.md");
  });
});

describe("APP-30 Download .md in the drawer header", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function captureDownload() {
    const blobParts: BlobPart[] = [];
    const OriginalBlob = globalThis.Blob;
    class CapturingBlob extends OriginalBlob {
      constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
        super(parts, options);
        if (parts) blobParts.push(...parts);
      }
    }
    vi.stubGlobal("Blob", CapturingBlob);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:applicant-md");
    const revokeUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    return { blobParts, names, revokeUrl };
  }

  it("sits next to Copy and downloads applicant-{id}.md with a polite confirmation (EN)", async () => {
    const { blobParts, names, revokeUrl } = captureDownload();
    const user = userEvent.setup();
    renderDrawer(fullApplicant, "en");
    const copy = screen.getByRole("button", { name: "Copy" });
    const btn = screen.getByRole("button", { name: "Download .md" });
    expect(copy.nextElementSibling).toBe(btn);
    expect(btn.closest(".drawer-header")).not.toBeNull();

    await user.click(btn);
    expect(names).toEqual(["applicant-app-1.md"]);
    expect(revokeUrl).toHaveBeenCalledWith("blob:applicant-md");
    expect(String(blobParts[0] ?? "")).toBe(applicantMarkdown(fullApplicant, "en", STRINGS.en));
    const status = screen.getByTestId("applicant-download-status");
    expect(status).toHaveTextContent("Applicant downloaded as Markdown.");
    expect(status).toHaveAttribute("aria-live", "polite");
  });

  it("uses the German label and confirmation", async () => {
    const { names } = captureDownload();
    const user = userEvent.setup();
    renderDrawer(baseApplicant, "de");
    await user.click(screen.getByRole("button", { name: "Als .md herunterladen" }));
    expect(names).toEqual(["applicant-app-1.md"]);
    expect(screen.getByTestId("applicant-download-status")).toHaveTextContent(
      "Bewerbung als Markdown heruntergeladen.",
    );
  });
});
