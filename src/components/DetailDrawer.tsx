import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Applicant, Interview, Note } from "../domain/schemas";
import { ApplicantInterviews } from "./Interviews";
import { useFocusTrap } from "../hooks/useFocusTrap";
import type { LocaleName } from "../lib/types";
import { formatApplicantPlainText } from "../lib/applicantText";
import { applicantMarkdown, downloadApplicantMarkdown } from "../lib/applicantMarkdown";
import type { UIStrings } from "../lib/i18n";

interface Props {
  applicant: Applicant;
  locale: LocaleName;
  strings: UIStrings;
  onClose: () => void;
  onAddNote: (body: string, reservedId?: string) => void;
  onDeleteNote?: (noteId: string) => void;
  /** APP-35: deletes a note and returns true when it was deleted, so the drawer can offer Undo. */
  onDeleteNoteWithUndo?: (noteId: string) => boolean;
  onRestoreNote?: (note: Note, index: number) => boolean;
  /** APP-28: replaces the body of one note; the note id and createdAt stay the same. */
  onEditNote?: (noteId: string, body: string) => void;
  onSetRating: (rating: 1 | 2 | 3 | 4 | 5) => void;
  applicants?: Applicant[];
  interviewNow?: Date;
  onInterviewsChange?: (interviews: Interview[]) => void;
}

function formatDate(value: string, locale: LocaleName): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale === "de" ? "de-DE" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function DetailDrawer({
  applicant,
  locale,
  strings,
  onClose,
  onAddNote,
  onDeleteNote,
  onDeleteNoteWithUndo,
  onRestoreNote,
  onEditNote,
  onSetRating,
  applicants,
  interviewNow,
  onInterviewsChange,
}: Props) {
  const titleId = useId();
  const noteId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState("");
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  // APP-29: status of the "copy email" button next to the mailto link.
  const [emailCopyStatus, setEmailCopyStatus] = useState("");
  // APP-30: confirmation of the "Download .md" button in the drawer header.
  const [downloadStatus, setDownloadStatus] = useState("");
  // APP-31: state of the "Copy as Markdown" button next to "Download .md".
  const [mdCopyState, setMdCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const mdCopyTimerRef = useRef<number | null>(null);
  // APP-28: the note being edited, and its draft text.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const editAreaRef = useRef<HTMLTextAreaElement>(null);
  // APP-35: only the latest deleted note, kept in memory while this drawer is open.
  const [deleted, setDeleted] = useState<{ note: Note; index: number } | null>(null);
  const [restoredStatus, setRestoredStatus] = useState("");
  const undoNoteRef = useRef<HTMLButtonElement>(null);
  const editNoteRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusRestoredRef = useRef<string | null>(null);

  useEffect(() => {
    if (deleted) undoNoteRef.current?.focus();
  }, [deleted]);

  useEffect(() => {
    const id = focusRestoredRef.current;
    if (id === null) return;
    const button = editNoteRefs.current.get(id);
    if (button) {
      button.focus();
      focusRestoredRef.current = null;
    }
  }, [applicant, deleted]);

  function deleteNote(id: string) {
    const index = applicant.notes.findIndex((item) => item.id === id);
    const item = applicant.notes[index];
    if (!onDeleteNoteWithUndo) {
      onDeleteNote?.(id);
      return;
    }
    const ok = onDeleteNoteWithUndo(id);
    if (ok && item && onRestoreNote) {
      setRestoredStatus("");
      setDeleted({ note: item, index });
    }
  }

  function undoDeleteNote() {
    if (!deleted || !onRestoreNote) return;
    if (applicant.notes.some((item) => item.id === deleted.note.id)) {
      setDeleted(null);
      return;
    }
    if (onRestoreNote(deleted.note, deleted.index)) {
      focusRestoredRef.current = deleted.note.id;
      setRestoredStatus(strings.noteRestored);
    }
    setDeleted(null);
  }

  useEffect(() => {
    if (editingId !== null) editAreaRef.current?.focus();
  }, [editingId]);

  useEffect(() => {
    return () => {
      if (mdCopyTimerRef.current !== null) window.clearTimeout(mdCopyTimerRef.current);
    };
  }, []);

  /** APP-31: copies exactly the Markdown that "Download .md" saves for this applicant. */
  async function handleCopyMarkdown() {
    const markdown = applicantMarkdown(applicant, locale, strings);
    let ok = true;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(markdown);
    } catch {
      ok = false;
    }
    if (mdCopyTimerRef.current !== null) {
      window.clearTimeout(mdCopyTimerRef.current);
      mdCopyTimerRef.current = null;
    }
    setMdCopyState(ok ? "copied" : "failed");
    if (ok) {
      mdCopyTimerRef.current = window.setTimeout(() => {
        mdCopyTimerRef.current = null;
        setMdCopyState("idle");
      }, 2000);
    }
  }

  function startEdit(noteId: string, body: string) {
    setDraft(body);
    setEditingId(noteId);
  }

  function stopEdit() {
    setEditingId(null);
    setDraft("");
  }

  function saveEdit(noteId: string) {
    const body = draft.trim();
    if (!body || !onEditNote) return;
    onEditNote(noteId, body);
    stopEdit();
  }

  async function handleCopy() {
    const text = formatApplicantPlainText(applicant, locale, strings);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(text);
      setCopyStatus(strings.copyApplicantSuccess);
    } catch {
      setCopyStatus(strings.copyApplicantFailed);
    }
  }
  async function handleCopyEmail() {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(applicant.email);
      setEmailCopyStatus(strings.copyEmailSuccess);
    } catch {
      setEmailCopyStatus(strings.copyEmailFailed);
    }
  }
  function handleDownloadMarkdown() {
    downloadApplicantMarkdown(applicant, locale, strings);
    setDownloadStatus(strings.downloadApplicantMdSuccess);
  }
  // Keep the focus trap stable across renders so it does not reset focus after note changes.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  const stableClose = useCallback(() => closeRef.current(), []);
  useFocusTrap(panelRef, true, stableClose);

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        ref={panelRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="drawer-header">
          <h2 id={titleId}>{applicant.name}</h2>
          <div className="drawer-actions">
            <button type="button" className="button" onClick={() => void handleCopy()}>
              {strings.copyApplicant}
            </button>
            <button type="button" className="button" onClick={handleDownloadMarkdown}>
              {strings.downloadApplicantMd}
            </button>
            <button type="button" className="button" onClick={() => void handleCopyMarkdown()}>
              {mdCopyState === "copied" ? strings.copiedShort : strings.copyApplicantMd}
            </button>
            <button type="button" className="button" onClick={onClose}>
              {strings.closeDrawer}
            </button>
          </div>
        </header>
        {copyStatus ? (
          <p role="status" aria-live="polite" className="drawer-status">
            {copyStatus}
          </p>
        ) : null}
        {downloadStatus ? (
          <p
            role="status"
            aria-live="polite"
            className="drawer-status"
            data-testid="applicant-download-status"
          >
            {downloadStatus}
          </p>
        ) : null}
        {mdCopyState !== "idle" ? (
          <p
            role="status"
            aria-live="polite"
            className="drawer-status"
            data-testid="applicant-md-copy-status"
          >
            {mdCopyState === "copied"
              ? strings.copyApplicantMdSuccess
              : strings.copyApplicantMdFailed}
          </p>
        ) : null}

        <section aria-labelledby="profile-h">
          <h3 id="profile-h">{strings.profileHeading}</h3>
          <p>
            <strong>{strings.emailLabel}:</strong>{" "}
            <a href={`mailto:${applicant.email}`}>{applicant.email}</a>{" "}
            <button
              type="button"
              className="button"
              aria-label={strings.copyEmailOf.replace("{name}", applicant.name)}
              onClick={() => void handleCopyEmail()}
            >
              {strings.copyEmail}
            </button>
          </p>
          {emailCopyStatus ? (
            <p
              role="status"
              aria-live="polite"
              className="drawer-status"
              data-testid="email-copy-status"
            >
              {emailCopyStatus}
            </p>
          ) : null}
          <p>
            <strong>{strings.roleLabel[applicant.roleId]}</strong>
          </p>
          <p>
            <strong>{strings.appliedLabel}:</strong> {formatDate(applicant.appliedAt, locale)}
          </p>
          <p>
            <strong>{strings.stageLabel[applicant.stage]}</strong>
          </p>
        </section>

        {onInterviewsChange && interviewNow && (
          <ApplicantInterviews
            applicant={applicant}
            applicants={applicants ?? [applicant]}
            now={interviewNow}
            locale={locale}
            onChange={onInterviewsChange}
          />
        )}

        <section aria-labelledby="rating-h">
          <h3 id="rating-h">{strings.ratingLabel}</h3>
          <label>
            <span className="sr-only">{strings.ratingLabel}</span>
            <select
              value={applicant.rating}
              onChange={(event) => onSetRating(Number(event.target.value) as 1 | 2 | 3 | 4 | 5)}
            >
              {([1, 2, 3, 4, 5] as const).map((value) => (
                <option key={value} value={value}>
                  {strings.rating(value)}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section aria-labelledby="timeline-h">
          <h3 id="timeline-h">{strings.timelineHeading}</h3>
          <ol className="timeline">
            {applicant.history.map((event, index) => (
              <li key={`${event.stage}-${event.enteredAt}-${index}`}>
                <strong>{strings.stageLabel[event.stage]}</strong>
                <div>{strings.timelineEntered(formatDate(event.enteredAt, locale))}</div>
                {event.exitedAt ? (
                  <div>{strings.timelineExited(formatDate(event.exitedAt, locale))}</div>
                ) : null}
                {event.reason ? <div>{event.reason}</div> : null}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="notes-h">
          <h3 id="notes-h">{strings.notesHeading}</h3>
          {deleted ? (
            <div className="note-actions">
              <span>{strings.noteDeleted}</span>
              <button ref={undoNoteRef} type="button" className="button" onClick={undoDeleteNote}>
                {strings.undoDeleteNote}
              </button>
            </div>
          ) : null}
          {onRestoreNote ? (
            <p
              role="status"
              aria-live="polite"
              className={restoredStatus ? "drawer-status" : "sr-only"}
            >
              {restoredStatus}
            </p>
          ) : null}
          {applicant.notes.length === 0 ? (
            <p>{strings.notesEmpty}</p>
          ) : (
            <ul className="note-list">
              {applicant.notes.map((item) => (
                <li key={item.id}>
                  {editingId === item.id ? (
                    <form
                      className="note-form note-edit"
                      onSubmit={(event) => {
                        event.preventDefault();
                        saveEdit(item.id);
                      }}
                    >
                      <label htmlFor={noteId + "-edit-" + item.id}>{strings.editNoteLabel}</label>
                      <textarea
                        id={noteId + "-edit-" + item.id}
                        ref={editAreaRef}
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            // Cancel the edit without closing the drawer.
                            event.preventDefault();
                            event.stopPropagation();
                            stopEdit();
                          }
                        }}
                      />
                      <div className="note-edit-actions">
                        <button
                          type="submit"
                          className="button"
                          disabled={draft.trim().length === 0}
                        >
                          {strings.saveNote}
                        </button>
                        <button type="button" className="button" onClick={() => stopEdit()}>
                          {strings.cancelNoteEdit}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p>{item.body}</p>
                      <p className="note-date">{formatDate(item.createdAt, locale)}</p>
                      <div className="note-actions">
                        {onEditNote ? (
                          <button
                            type="button"
                            className="button"
                            ref={(el) => {
                              if (el) editNoteRefs.current.set(item.id, el);
                              else editNoteRefs.current.delete(item.id);
                            }}
                            onClick={() => startEdit(item.id, item.body)}
                          >
                            {strings.editNote}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="button"
                          onClick={() => deleteNote(item.id)}
                        >
                          {strings.deleteNote}
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form
            className="note-form"
            onSubmit={(event) => {
              event.preventDefault();
              const body = note.trim();
              if (!body) return;
              if (deleted) onAddNote(body, deleted.note.id);
              else onAddNote(body);
              setNote("");
            }}
          >
            <label htmlFor={noteId}>{strings.notePlaceholder}</label>
            <textarea id={noteId} value={note} onChange={(event) => setNote(event.target.value)} />
            <button type="submit" className="button">
              {strings.addNote}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
