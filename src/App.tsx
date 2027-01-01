import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Board } from "./components/Board";
import { StatsStrip } from "./components/StatsStrip";
import { Toolbar } from "./components/Toolbar";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { DetailDrawer } from "./components/DetailDrawer";
import { UpcomingInterviews } from "./components/Interviews";
import { ReasonDialog } from "./components/ReasonDialog";
import { ShortcutsDialog } from "./components/ShortcutsDialog";
import { restoreNote, type MoveError } from "./domain/moves";
import { runGraphql } from "./graphql/execute";
import { generateApplicants } from "./domain/seed";
import type { Applicant, Stage } from "./domain/schemas";
import { useStoredState } from "./hooks/useStoredState";
import { DEMO_TODAY } from "./lib/demo";
import { resolveShortcut } from "./lib/shortcuts";
import { boardSummaryMarkdown, downloadBoardMarkdown } from "./lib/boardMarkdown";
import { downloadApplicantsCsv } from "./lib/csvExport";
import {
  matchesFilters,
  clearFilters,
  parseFilters,
  serializeFilters,
  sortApplicants,
  type BoardFilters,
} from "./lib/filters";
import { STRINGS } from "./lib/i18n";
import {
  KEYS,
  defaultLocale,
  defaultMotion,
  defaultTheme,
  downloadBoardBackup,
  localeSchema,
  motionSchema,
  openBoard,
  parseBoardBackup,
  readFileText,
  themeSchema,
  writeBoard,
} from "./lib/storage";
import type { LocaleName, MotionName, ThemeName } from "./lib/types";
import { downloadBoardRecovery } from "./lib/boardBackup";
import { LocaleToggle } from "./theme/LocaleToggle";
import { MotionToggle } from "./theme/MotionToggle";
import { ThemeSwitcher } from "./theme/ThemeSwitcher";
import { applyMotion, applyTheme, prefersReducedMotion } from "./theme/themes";

/** APP-32: the applicant as it was right before the latest successful stage move. */
interface UndoableMove {
  id: string;
  before: Applicant;
  to: Stage;
}

const UNDO_MOVE_MS = 10_000;

interface AppProps {
  now?: Date;
  initialApplicants?: Applicant[];
}

export function App({ now = DEMO_TODAY, now: explicitNow, initialApplicants }: AppProps) {
  // Interviews use the real clock; the demo date only fixes the seeded board.
  const [clock, setClock] = useState(() => new Date());
  const interviewNow = explicitNow ?? clock;
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const [theme, setTheme] = useStoredState<ThemeName>(KEYS.theme, themeSchema, defaultTheme());
  const [motion, setMotion] = useStoredState<MotionName>(
    KEYS.motion,
    motionSchema,
    defaultMotion(),
  );
  const [locale, setLocale] = useStoredState<LocaleName>(
    KEYS.locale,
    localeSchema,
    defaultLocale(),
  );
  const reducedMotion = prefersReducedMotion();
  const strings = STRINGS[locale];
  const seedBoard = () => generateApplicants({ referenceDate: DEMO_TODAY });
  const [initialBoard] = useState(() =>
    initialApplicants ? { applicants: initialApplicants, recovery: null } : openBoard(seedBoard),
  );
  const [applicants, setApplicants] = useState<Applicant[]>(initialBoard.applicants);
  const [recovery, setRecovery] = useState(initialBoard.recovery);
  const [saveFailed, setSaveFailed] = useState(false);
  const [moveMessage, setMoveMessage] = useState<string | null>(null);
  const [pendingReject, setPendingReject] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingImport, setPendingImport] = useState<Applicant[] | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [undoMove, setUndoMove] = useState<UndoableMove | null>(null);
  const [undoAnnouncement, setUndoAnnouncement] = useState("");
  const undoTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [filters, setFilters] = useState<BoardFilters>(() => parseFilters(window.location.search));

  function updateFilters(next: BoardFilters) {
    setFilters(next);
    const path = `${window.location.pathname}${serializeFilters(next)}${window.location.hash}`;
    window.history.replaceState(null, "", path);
  }

  function resetFilters() {
    updateFilters(clearFilters());
    searchInputRef.current?.focus();
  }

  function clearUndoMove() {
    clearTimeout(undoTimer.current);
    setUndoMove(null);
  }

  function save(next: Applicant[]): boolean {
    // If the storage could not be read at startup, keep whatever it holds before replacing it.
    const unreadableStorage = recovery !== null && recovery.raw === null && !recovery.copied;
    const saved = unreadableStorage ? writeBoard(next, true) : writeBoard(next);
    setSaveFailed(!saved);
    if (saved && recovery && !recovery.copied) {
      setRecovery(recovery.raw === null ? null : { ...recovery, copied: true });
    }
    return saved;
  }

  function commit(next: Applicant[]): boolean {
    setApplicants(next);
    const saved = save(next);
    // Any later board change ends the undo offer, so undo only ever reverts the latest move.
    clearUndoMove();
    return saved;
  }

  useEffect(() => () => clearTimeout(undoTimer.current), []);

  function undoLastMove() {
    if (!undoMove) return;
    const { id, before } = undoMove;
    const restored = applicants.map((applicant) => (applicant.id === id ? before : applicant));
    commit(restored);
    setUndoAnnouncement(strings.undoMoveDone(before.name));
  }

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(
    () => applyMotion(motion, document.documentElement, reducedMotion),
    [motion, reducedMotion],
  );
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = strings.documentTitle;
  }, [locale, strings.documentTitle]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const action = resolveShortcut(event);
      if (action === "focus-search") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (action === "open-help") {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  function operate<T>(source: string, variableValues?: Record<string, unknown>) {
    return runGraphql<T>(source, { applicants, now }, variableValues);
  }

  function applyMove(id: string, to: Stage, reason?: string) {
    const result = operate<{ moveApplicant: { ok: boolean; error: string | null } }>(
      `mutation ($id: ID!, $to: Stage!, $reason: String) {
        moveApplicant(id: $id, to: $to, reason: $reason) { ok error }
      }`,
      reason === undefined ? { id, to } : { id, to, reason },
    );
    if (result.errors?.length) {
      setMoveMessage(result.errors[0]?.message ?? "GraphQL error");
      return;
    }
    const payload = result.data?.moveApplicant;
    if (!payload?.ok) {
      if (payload?.error === "rejected-needs-reason") {
        setPendingReject(id);
        setMoveMessage(null);
        return;
      }
      if (payload?.error === "hired-is-terminal" || payload?.error === "already-there") {
        const error: MoveError = payload.error;
        setMoveMessage(strings.moveError[error]);
        return;
      }
      setMoveMessage(payload?.error ?? strings.moveError["already-there"]);
      return;
    }
    const before = applicants.find((applicant) => applicant.id === id);
    commit(result.applicants);
    setMoveMessage(null);
    setPendingReject(null);
    setUndoAnnouncement("");
    if (before) {
      setUndoMove({ id, before: structuredClone(before), to });
      clearTimeout(undoTimer.current);
      undoTimer.current = setTimeout(() => setUndoMove(null), UNDO_MOVE_MS);
    }
  }

  function copySummary() {
    const markdown = boardSummaryMarkdown(applicants, filters, strings, now);
    const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      setStatusMessage(strings.copySummaryFailed);
      return;
    }
    void clipboard.writeText(markdown).then(
      () => {
        setMoveMessage(null);
        setStatusMessage(strings.copySummarySuccess);
      },
      () => setStatusMessage(strings.copySummaryFailed),
    );
  }

  function downloadSummary() {
    downloadBoardMarkdown(applicants, filters, strings, now);
    setMoveMessage(null);
    setStatusMessage(strings.downloadSummarySuccess);
  }

  const pending = applicants.find((row) => row.id === pendingReject);
  const openApplicant = applicants.find((row) => row.id === openId);

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        {strings.skipToContent}
      </a>
      <header className="app-header">
        <div>
          <h1 className="app-title">{strings.title}</h1>
          <p className="app-sub">
            {strings.company} · {strings.subtitle}
          </p>
        </div>
        <div className="theme-tools">
          <LocaleToggle value={locale} onChange={setLocale} strings={strings} />
          <ThemeSwitcher value={theme} onChange={setTheme} strings={strings} />
          <MotionToggle
            value={motion}
            onChange={setMotion}
            reducedMotion={reducedMotion}
            strings={strings}
          />
          <button
            type="button"
            className="button"
            onClick={() => {
              const filtered = sortApplicants(
                applicants.filter((applicant) => matchesFilters(applicant, filters, now)),
                filters.sort,
                now,
              );
              downloadApplicantsCsv(filtered, strings, now);
              setMoveMessage(null);
              setStatusMessage(strings.exportCsvSuccess(filtered.length));
            }}
          >
            {strings.exportCsv}
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              downloadBoardBackup(applicants, now);
              setMoveMessage(null);
              setStatusMessage(strings.exportSuccess);
            }}
          >
            {strings.exportBoard}
          </button>
          <button type="button" className="button" onClick={() => fileInputRef.current?.click()}>
            {strings.importBoard}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            aria-label={strings.importBoard}
            style={{ display: "none" }}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void readFileText(file).then((raw) => {
                const parsed = parseBoardBackup(raw);
                if (!parsed.ok) {
                  setStatusMessage(null);
                  setMoveMessage(strings.importInvalid(parsed.error));
                  return;
                }
                setMoveMessage(null);
                setPendingImport(parsed.applicants);
              });
            }}
          />
          <button type="button" className="button" onClick={() => setConfirmReset(true)}>
            {strings.resetDemo}
          </button>
        </div>
      </header>
      <main id="main" className="app-main" tabIndex={-1}>
        {recovery && (
          <div role="alert" className="move-alert storage-alert">
            <p>
              {recovery.raw === null
                ? strings.recoveryUnavailable
                : recovery.copied
                  ? strings.recoveryCopied
                  : strings.recoveryNotCopied}
            </p>
            <div className="storage-alert-actions">
              {recovery.raw !== null && (
                <button
                  type="button"
                  className="button"
                  onClick={() => downloadBoardRecovery(recovery.raw ?? "", now)}
                >
                  {strings.recoveryDownload}
                </button>
              )}
              <button
                type="button"
                className="button"
                onClick={() => fileInputRef.current?.click()}
              >
                {strings.recoveryRestore}
              </button>
            </div>
          </div>
        )}
        {saveFailed && (
          <div role="alert" className="move-alert storage-alert">
            <p>{strings.saveFailed}</p>
            <div className="storage-alert-actions">
              <button
                type="button"
                className="button"
                onClick={() => {
                  downloadBoardBackup(applicants, now);
                  setMoveMessage(null);
                  setStatusMessage(strings.exportSuccess);
                }}
              >
                {strings.saveFailedDownload}
              </button>
              <button type="button" className="button" onClick={() => save(applicants)}>
                {strings.saveRetry}
              </button>
            </div>
          </div>
        )}
        <p className="board-note">{strings.fictionalNote}</p>
        <StatsStrip applicants={applicants} now={now} strings={strings} />
        <UpcomingInterviews
          applicants={applicants}
          now={interviewNow}
          locale={locale}
          strings={strings}
          onOpen={setOpenId}
        />
        <h2 className="board-heading">{strings.boardHeading}</h2>
        <Toolbar
          filters={filters}
          onChange={updateFilters}
          strings={strings}
          onCopySummary={copySummary}
          onDownloadSummary={downloadSummary}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          searchRef={searchInputRef}
          onClearFilters={resetFilters}
        />
        {moveMessage && (
          <p role="alert" className="move-alert">
            {moveMessage}
          </p>
        )}
        {statusMessage && (
          <p role="status" className="board-note">
            {statusMessage}
          </p>
        )}
        {undoMove && (
          <p className="board-note undo-move">
            <span>{strings.movedTo(undoMove.before.name, strings.stageLabel[undoMove.to])}</span>{" "}
            <button type="button" className="button" onClick={undoLastMove}>
              {strings.undoMove}
            </button>
          </p>
        )}
        <p aria-live="polite" className="sr-only undo-move-live">
          {undoAnnouncement}
        </p>
        <Board
          applicants={applicants}
          now={now}
          strings={strings}
          filters={filters}
          onMove={applyMove}
          onOpen={setOpenId}
        />
        <p className="graphql-note">{strings.graphqlNote}</p>
      </main>
      {pendingImport && (
        <ConfirmDialog
          title={strings.importTitle}
          body={strings.importBody(pendingImport.length)}
          confirmLabel={strings.importConfirm}
          cancelLabel={strings.resetCancel}
          onCancel={() => setPendingImport(null)}
          onConfirm={() => {
            const saved = commit(pendingImport);
            setStatusMessage(saved ? strings.importSuccess(pendingImport.length) : null);
            setMoveMessage(null);
            setPendingImport(null);
            setPendingReject(null);
            setOpenId(null);
          }}
        />
      )}
      {confirmReset && (
        <ConfirmDialog
          title={strings.resetTitle}
          body={strings.resetBody}
          confirmLabel={strings.resetConfirm}
          cancelLabel={strings.resetCancel}
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            const result = operate<{ resetBoard: { id: string }[] }>(
              "mutation { resetBoard { id } }",
            );
            if (!result.errors) commit(result.applicants);
            setConfirmReset(false);
            setMoveMessage(null);
            setPendingReject(null);
            setOpenId(null);
          }}
        />
      )}
      {openApplicant && (
        <DetailDrawer
          key={openApplicant.id}
          applicant={openApplicant}
          applicants={applicants}
          interviewNow={interviewNow}
          onInterviewsChange={(interviews) => {
            setClock(new Date());
            commit(
              applicants.map((row) => (row.id === openApplicant.id ? { ...row, interviews } : row)),
            );
          }}
          locale={locale}
          strings={strings}
          onClose={() => setOpenId(null)}
          onAddNote={(body, reservedId) => {
            const result = operate(
              `mutation ($id: ID!, $body: String!) { addNote(id: $id, body: $body) { id } }`,
              { id: openApplicant.id, body },
            );
            if (result.errors) return;
            // A new note must not reuse the id of a note that can still be restored.
            const next =
              reservedId === undefined
                ? result.applicants
                : result.applicants.map((row) => {
                    if (
                      row.id !== openApplicant.id ||
                      row.notes.length <= openApplicant.notes.length
                    )
                      return row;
                    const last = row.notes[row.notes.length - 1];
                    if (!last || last.id !== reservedId) return row;
                    const used = new Set([reservedId, ...row.notes.map((n) => n.id)]);
                    let suffix = 2;
                    while (used.has(reservedId + "-" + String(suffix))) suffix += 1;
                    return {
                      ...row,
                      notes: [
                        ...row.notes.slice(0, -1),
                        { ...last, id: reservedId + "-" + String(suffix) },
                      ],
                    };
                  });
            commit(next);
          }}
          onEditNote={(noteId, body) => {
            const result = operate(
              "mutation ($id: ID!, $noteId: ID!, $body: String!) { editNote(id: $id, noteId: $noteId, body: $body) { id } }",
              { id: openApplicant.id, noteId, body },
            );
            if (!result.errors) commit(result.applicants);
          }}
          onDeleteNoteWithUndo={(noteId) => {
            const result = operate<{ removeNote: { id: string } | null }>(
              `mutation ($id: ID!, $noteId: ID!) { removeNote(id: $id, noteId: $noteId) { id } }`,
              { id: openApplicant.id, noteId },
            );
            if (result.errors || !result.data?.removeNote) return false;
            commit(result.applicants);
            const after = result.applicants.find((row) => row.id === openApplicant.id);
            return (
              openApplicant.notes.some((n) => n.id === noteId) &&
              after !== undefined &&
              !after.notes.some((n) => n.id === noteId)
            );
          }}
          onRestoreNote={(note, index) => {
            const next = restoreNote(openApplicant, note, index);
            if (next === openApplicant) return false;
            commit(applicants.map((row) => (row.id === openApplicant.id ? next : row)));
            return true;
          }}
          onSetRating={(rating) => {
            const result = operate(
              `mutation ($id: ID!, $rating: Int!) { setRating(id: $id, rating: $rating) { id } }`,
              { id: openApplicant.id, rating },
            );
            if (!result.errors) commit(result.applicants);
          }}
        />
      )}
      {shortcutsOpen && (
        <ShortcutsDialog strings={strings} onClose={() => setShortcutsOpen(false)} />
      )}
      {pending && (
        <ReasonDialog
          name={pending.name}
          strings={strings}
          onCancel={() => setPendingReject(null)}
          onConfirm={(reason) => applyMove(pending.id, "rejected", reason)}
        />
      )}
    </div>
  );
}
