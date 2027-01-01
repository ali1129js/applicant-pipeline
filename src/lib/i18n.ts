import type { RoleId, Stage } from "../domain/schemas";
import type { LocaleName, ThemeName } from "./types";

export interface UIStrings {
  skipToContent: string;
  title: string;
  company: string;
  subtitle: string;
  documentTitle: string;
  theme: string;
  language: string;
  localeEn: string;
  localeDe: string;
  themeLabel: Record<ThemeName, string>;
  animatedBackground: string;
  animatedBackgroundReduced: string;
  boardHeading: string;
  fictionalNote: string;
  emptyColumn: string;
  daysInStage: (days: number) => string;
  rating: (value: number) => string;
  stageLabel: Record<Stage, string>;
  roleLabel: Record<RoleId, string>;
  moveTo: (name: string) => string;
  moveError: {
    "already-there": string;
    "rejected-needs-reason": string;
    "hired-is-terminal": string;
  };
  rejectTitle: string;
  rejectBody: (name: string) => string;
  rejectReasonLabel: string;
  rejectConfirm: string;
  rejectCancel: string;
  resetDemo: string;
  resetTitle: string;
  resetBody: string;
  resetConfirm: string;
  resetCancel: string;
  exportBoard: string;
  importBoard: string;
  importTitle: string;
  importBody: (count: number) => string;
  importConfirm: string;
  importSuccess: (count: number) => string;
  importInvalid: (reason: string) => string;
  exportSuccess: string;
  saveFailed: string;
  saveFailedDownload: string;
  saveRetry: string;
  recoveryCopied: string;
  recoveryNotCopied: string;
  recoveryUnavailable: string;
  recoveryDownload: string;
  recoveryRestore: string;
  exportCsv: string;
  movedTo: (name: string, stage: string) => string;
  undoMove: string;
  undoMoveDone: (name: string) => string;
  printBoard: string;
  shortcutsButton: string;
  shortcutsTitle: string;
  shortcutsClose: string;
  shortcutDesc: Record<"search" | "help" | "close", string>;
  exportCsvSuccess: (count: number) => string;
  copySummary: string;
  copySummarySuccess: string;
  copySummaryFailed: string;
  downloadSummary: string;
  downloadSummarySuccess: string;
  copyApplicant: string;
  copyApplicantSuccess: string;
  copyApplicantFailed: string;
  /** APP-30: download one applicant from the drawer as a Markdown file. */
  downloadApplicantMd: string;
  downloadApplicantMdSuccess: string;
  copyApplicantMd: string;
  copiedShort: string;
  copyApplicantMdSuccess: string;
  copyApplicantMdFailed: string;
  copyEmail: string;
  copyEmailOf: string;
  copyEmailSuccess: string;
  copyEmailFailed: string;
  summaryTitle: string;
  summaryCounts: string;
  summaryApplicants: string;
  summaryNone: string;
  summaryColStage: string;
  summaryColCount: string;
  summaryColName: string;
  summaryColRole: string;
  summaryColRating: string;
  csvHeaders: {
    name: string;
    email: string;
    role: string;
    stage: string;
    rating: string;
    daysInStage: string;
    appliedAt: string;
    notes: string;
    rejectionReason: string;
  };
  search: string;
  searchPlaceholder: string;
  filterRole: string;
  filterRating: string;
  filterAll: string;
  filterWaiting: string;
  filterWaiting7: string;
  filterWaiting14: string;
  sortBy: string;
  sortName: string;
  sortRating: string;
  sortDays: string;
  sortApplied: string;
  sortAppliedOldest: string;
  clearFilters: string;
  activeFilters: (count: number) => string;
  viewProfile: (name: string) => string;
  closeDrawer: string;
  profileHeading: string;
  emailLabel: string;
  appliedLabel: string;
  timelineHeading: string;
  timelineEntered: (date: string) => string;
  timelineExited: (date: string) => string;
  notesHeading: string;
  notesEmpty: string;
  addNote: string;
  notePlaceholder: string;
  deleteNote: string;
  noteDeleted: string;
  undoDeleteNote: string;
  noteRestored: string;
  editNote: string;
  editNoteLabel: string;
  saveNote: string;
  cancelNoteEdit: string;
  ratingLabel: string;
  statsHeading: string;
  statsConversion: string;
  statsMedian: string;
  statsRoles: string;
  statsReached: (count: number) => string;
  statsConversionOf: (pct: number) => string;
  statsMedianDays: (days: number) => string;
  statsNoMedian: string;
  statsTotal: (count: number) => string;
  graphqlNote: string;
}

export const COMPANY = "Demo Talent GmbH";

export const STRINGS: Record<LocaleName, UIStrings> = {
  en: {
    skipToContent: "Skip to content",
    title: "Applicant Pipeline",
    company: COMPANY,
    subtitle: "A hiring board for a fictional talent team.",
    documentTitle: "Applicant Pipeline",
    theme: "Theme",
    language: "Language",
    localeEn: "EN",
    localeDe: "DE",
    themeLabel: { khaki: "Khaki", graphite: "Graphite", midnight: "Midnight" },
    animatedBackground: "Animated background",
    animatedBackgroundReduced: "Animated background (reduced motion is on)",
    boardHeading: "Hiring pipeline",
    fictionalNote: "All names and roles are made up for this demo.",
    emptyColumn: "No applicants in this stage.",
    daysInStage: (days) => (days === 1 ? "1 day in stage" : `${days} days in stage`),
    rating: (value) => `Rating ${value} of 5`,
    stageLabel: {
      applied: "Applied",
      screening: "Screening",
      interview: "Interview",
      offer: "Offer",
      hired: "Hired",
      rejected: "Rejected",
    },
    roleLabel: {
      "frontend-engineer": "Frontend Engineer",
      "backend-engineer": "Backend Engineer",
      "product-designer": "Product Designer",
      "customer-success": "Customer Success",
    },
    moveTo: (name) => `Move ${name}`,
    moveError: {
      "already-there": "This applicant is already in that stage.",
      "rejected-needs-reason": "Moving to Rejected needs a reason.",
      "hired-is-terminal": "Hired applicants cannot be moved.",
    },
    rejectTitle: "Reason for rejection",
    rejectBody: (name) => `Please give a reason for rejecting ${name}.`,
    rejectReasonLabel: "Reason",
    rejectConfirm: "Reject",
    rejectCancel: "Cancel",
    resetDemo: "Reset demo",
    resetTitle: "Reset the demo board?",
    resetBody:
      "This replaces the current board with the original seeded applicants. It cannot be undone.",
    resetConfirm: "Reset",
    resetCancel: "Cancel",
    exportBoard: "Export JSON",
    importBoard: "Import JSON",
    importTitle: "Replace board from backup?",
    importBody: (count) =>
      `This replaces the current board with ${count} applicant(s) from the backup file.`,
    importConfirm: "Import",
    importSuccess: (count) => `Imported ${count} applicant(s) from backup.`,
    importInvalid: (reason) =>
      `Could not import backup: ${reason}. Your current board was not changed.`,
    exportSuccess: "Board backup downloaded.",
    saveFailed:
      "Your latest changes are not saved in this browser. Download a backup to keep them, or retry saving.",
    saveFailedDownload: "Download current board",
    saveRetry: "Retry saving",
    recoveryCopied:
      "The saved board could not be read. A copy of the original data was kept, and the demo board was loaded.",
    recoveryNotCopied:
      "The saved board could not be read, and no recovery copy could be saved. The original data stays unchanged until it can be copied.",
    recoveryUnavailable:
      "The browser storage could not be read. Changes to the board will not overwrite it until it can be read again.",
    recoveryDownload: "Download original data",
    recoveryRestore: "Restore a backup",
    exportCsv: "Export CSV",
    movedTo: (name, stage) => `${name} moved to ${stage}`,
    undoMove: "Undo",
    undoMoveDone: (name) => `Move of ${name} undone.`,
    printBoard: "Print board",
    shortcutsButton: "Shortcuts (?)",
    shortcutsTitle: "Keyboard shortcuts",
    shortcutsClose: "Close",
    shortcutDesc: {
      search: "Focus search",
      help: "Open keyboard shortcuts",
      close: "Close open dialog or drawer",
    },
    copySummary: "Copy summary",
    copySummarySuccess: "Summary copied as Markdown.",
    copySummaryFailed: "Could not copy the summary.",
    downloadSummary: "Download .md",
    downloadSummarySuccess: "Board summary downloaded as Markdown.",
    copyApplicant: "Copy",
    copyApplicantSuccess: "Applicant copied to clipboard.",
    copyApplicantFailed: "Could not copy applicant.",
    downloadApplicantMd: "Download .md",
    downloadApplicantMdSuccess: "Applicant downloaded as Markdown.",
    copyApplicantMd: "Copy as Markdown",
    copiedShort: "Copied",
    copyApplicantMdSuccess: "Applicant Markdown copied to clipboard.",
    copyApplicantMdFailed: "Could not copy the applicant Markdown.",
    copyEmail: "Copy",
    copyEmailOf: "Copy email of {name}",
    copyEmailSuccess: "Copied",
    copyEmailFailed: "Could not copy the email.",
    summaryTitle: "Board summary",
    summaryCounts: "Applicants per column",
    summaryApplicants: "Filtered applicants",
    summaryNone: "No applicants match the current filters.",
    summaryColStage: "Column",
    summaryColCount: "Count",
    summaryColName: "Name",
    summaryColRole: "Role",
    summaryColRating: "Rating",
    exportCsvSuccess: (count) =>
      count === 1 ? "Exported 1 applicant to CSV." : `Exported ${count} applicants to CSV.`,
    csvHeaders: {
      name: "Name",
      email: "Email",
      role: "Role",
      stage: "Stage",
      rating: "Rating",
      daysInStage: "Days in stage",
      appliedAt: "Applied",
      notes: "Notes",
      rejectionReason: "Rejection reason",
    },
    search: "Search",
    searchPlaceholder: "Search by name, email or notes",
    filterRole: "Role",
    filterRating: "Rating",
    filterAll: "All",
    filterWaiting: "Time in stage",
    filterWaiting7: "7+ days",
    filterWaiting14: "14+ days",
    sortBy: "Sort",
    sortName: "Name",
    sortRating: "Rating",
    sortDays: "Days in stage",
    sortApplied: "Applied date (newest first)",
    sortAppliedOldest: "Applied date (oldest first)",
    clearFilters: "Clear filters",
    activeFilters: (count) => (count === 1 ? "1 active filter" : `${count} active filters`),
    viewProfile: (name) => `View ${name}`,
    closeDrawer: "Close details",
    profileHeading: "Profile",
    emailLabel: "Email",
    appliedLabel: "Applied",
    timelineHeading: "Stage history",
    timelineEntered: (date) => `Entered ${date}`,
    timelineExited: (date) => `Left ${date}`,
    notesHeading: "Notes",
    notesEmpty: "No notes yet.",
    addNote: "Add note",
    notePlaceholder: "Write a note",
    deleteNote: "Delete note",
    noteDeleted: "Note deleted.",
    undoDeleteNote: "Undo",
    noteRestored: "Note restored.",
    editNote: "Edit",
    editNoteLabel: "Edit note",
    saveNote: "Save",
    cancelNoteEdit: "Cancel",
    ratingLabel: "Rating",
    statsHeading: "Pipeline stats",
    statsConversion: "Conversion",
    statsMedian: "Median days in stage",
    statsRoles: "Applicants by role",
    statsReached: (count) => (count === 1 ? "1 reached" : `${count} reached`),
    statsConversionOf: (pct) => `${pct}% of previous stage`,
    statsMedianDays: (days) => (days === 1 ? "1 day" : `${days} days`),
    statsNoMedian: "No samples yet",
    statsTotal: (count) => (count === 1 ? "1 applicant in total" : `${count} applicants in total`),
    graphqlNote: "Board updates run through an in-browser GraphQL schema. There is no server.",
  },
  de: {
    skipToContent: "Zum Inhalt springen",
    title: "Bewerberpipeline",
    company: COMPANY,
    subtitle: "Ein Einstellungsboard für ein fiktives Talent-Team.",
    documentTitle: "Bewerberpipeline",
    theme: "Thema",
    language: "Sprache",
    localeEn: "EN",
    localeDe: "DE",
    themeLabel: { khaki: "Khaki", graphite: "Graphit", midnight: "Mitternacht" },
    animatedBackground: "Animierter Hintergrund",
    animatedBackgroundReduced: "Animierter Hintergrund (reduzierte Bewegung ist aktiv)",
    boardHeading: "Einstellungspipeline",
    fictionalNote: "Alle Namen und Rollen in dieser Demo sind erfunden.",
    emptyColumn: "Keine Bewerbungen in dieser Stufe.",
    daysInStage: (days) => (days === 1 ? "1 Tag in der Stufe" : `${days} Tage in der Stufe`),
    rating: (value) => `Bewertung ${value} von 5`,
    stageLabel: {
      applied: "Eingegangen",
      screening: "Prüfung",
      interview: "Gespräch",
      offer: "Angebot",
      hired: "Eingestellt",
      rejected: "Abgelehnt",
    },
    roleLabel: {
      "frontend-engineer": "Frontend-Ingenieur",
      "backend-engineer": "Backend-Ingenieur",
      "product-designer": "Produktdesigner",
      "customer-success": "Customer Success",
    },
    moveTo: (name) => `${name} verschieben`,
    moveError: {
      "already-there": "Diese Bewerbung ist bereits in dieser Stufe.",
      "rejected-needs-reason": "Für eine Ablehnung ist ein Grund nötig.",
      "hired-is-terminal": "Eingestellte Personen können nicht verschoben werden.",
    },
    rejectTitle: "Grund der Ablehnung",
    rejectBody: (name) => `Bitte einen Grund angeben, warum ${name} abgelehnt wird.`,
    rejectReasonLabel: "Grund",
    rejectConfirm: "Ablehnen",
    rejectCancel: "Abbrechen",
    resetDemo: "Demo zurücksetzen",
    resetTitle: "Demo-Board zurücksetzen?",
    resetBody:
      "Das aktuelle Board wird durch die ursprünglichen Demodaten ersetzt. Das lässt sich nicht rückgängig machen.",
    resetConfirm: "Zurücksetzen",
    resetCancel: "Abbrechen",
    exportBoard: "JSON exportieren",
    importBoard: "JSON importieren",
    importTitle: "Board aus Backup ersetzen?",
    importBody: (count) =>
      `Dadurch wird das aktuelle Board durch ${count} Bewerbung(en) aus der Backup-Datei ersetzt.`,
    importConfirm: "Importieren",
    importSuccess: (count) => `${count} Bewerbung(en) aus dem Backup importiert.`,
    importInvalid: (reason) =>
      `Backup konnte nicht importiert werden: ${reason}. Das aktuelle Board wurde nicht verändert.`,
    exportSuccess: "Board-Backup heruntergeladen.",
    saveFailed:
      "Die letzten Änderungen sind in diesem Browser nicht gespeichert. Zum Behalten der Änderungen ein Backup herunterladen oder das Speichern erneut versuchen.",
    saveFailedDownload: "Aktuelles Board herunterladen",
    saveRetry: "Erneut speichern",
    recoveryCopied:
      "Das gespeicherte Board konnte nicht gelesen werden. Eine Kopie der Originaldaten wurde gesichert, und das Demo-Board wurde geladen.",
    recoveryNotCopied:
      "Das gespeicherte Board konnte nicht gelesen werden. Es konnte keine Sicherungskopie gespeichert werden. Die Originaldaten bleiben unverändert, bis sie kopiert werden können.",
    recoveryUnavailable:
      "Der Browserspeicher konnte nicht gelesen werden. Änderungen am Board werden erst gespeichert, wenn er wieder gelesen werden kann.",
    recoveryDownload: "Originaldaten herunterladen",
    recoveryRestore: "Backup wiederherstellen",
    exportCsv: "CSV exportieren",
    movedTo: (name, stage) => `${name} nach ${stage} verschoben`,
    undoMove: "Rückgängig",
    undoMoveDone: (name) => `Verschieben von ${name} rückgängig gemacht.`,
    printBoard: "Board drucken",
    shortcutsButton: "Tastenkürzel (?)",
    shortcutsTitle: "Tastenkürzel",
    shortcutsClose: "Schließen",
    shortcutDesc: {
      search: "Suche fokussieren",
      help: "Tastenkürzel öffnen",
      close: "Offenen Dialog oder Bereich schließen",
    },
    copySummary: "Zusammenfassung kopieren",
    copySummarySuccess: "Zusammenfassung als Markdown kopiert.",
    copySummaryFailed: "Zusammenfassung konnte nicht kopiert werden.",
    downloadSummary: ".md herunterladen",
    downloadSummarySuccess: "Board-Zusammenfassung als Markdown heruntergeladen.",
    copyApplicant: "Kopieren",
    copyApplicantSuccess: "Bewerbung in die Zwischenablage kopiert.",
    copyApplicantFailed: "Bewerbung konnte nicht kopiert werden.",
    downloadApplicantMd: "Als .md herunterladen",
    downloadApplicantMdSuccess: "Bewerbung als Markdown heruntergeladen.",
    copyApplicantMd: "Als Markdown kopieren",
    copiedShort: "Kopiert",
    copyApplicantMdSuccess: "Bewerbung als Markdown in die Zwischenablage kopiert.",
    copyApplicantMdFailed: "Bewerbung konnte nicht als Markdown kopiert werden.",
    copyEmail: "Kopieren",
    copyEmailOf: "E-Mail von {name} kopieren",
    copyEmailSuccess: "Kopiert",
    copyEmailFailed: "E-Mail konnte nicht kopiert werden.",
    summaryTitle: "Board-Zusammenfassung",
    summaryCounts: "Bewerbungen pro Spalte",
    summaryApplicants: "Gefilterte Bewerbungen",
    summaryNone: "Keine Bewerbungen passen zu den aktuellen Filtern.",
    summaryColStage: "Spalte",
    summaryColCount: "Anzahl",
    summaryColName: "Name",
    summaryColRole: "Rolle",
    summaryColRating: "Bewertung",
    exportCsvSuccess: (count) =>
      count === 1 ? "1 Bewerbung als CSV exportiert." : `${count} Bewerbungen als CSV exportiert.`,
    csvHeaders: {
      name: "Name",
      email: "E-Mail",
      role: "Rolle",
      stage: "Stufe",
      rating: "Bewertung",
      daysInStage: "Tage in der Stufe",
      appliedAt: "Eingegangen",
      notes: "Notizen",
      rejectionReason: "Ablehnungsgrund",
    },
    search: "Suche",
    searchPlaceholder: "Nach Name, E-Mail oder Notizen suchen",
    filterRole: "Rolle",
    filterRating: "Bewertung",
    filterAll: "Alle",
    filterWaiting: "Zeit in der Phase",
    filterWaiting7: "Ab 7 Tagen",
    filterWaiting14: "Ab 14 Tagen",
    sortBy: "Sortierung",
    sortName: "Name",
    sortRating: "Bewertung",
    sortDays: "Tage in der Stufe",
    sortApplied: "Bewerbungsdatum (neueste zuerst)",
    sortAppliedOldest: "Bewerbungsdatum (älteste zuerst)",
    clearFilters: "Filter zurücksetzen",
    activeFilters: (count) => (count === 1 ? "1 aktiver Filter" : `${count} aktive Filter`),
    viewProfile: (name) => `${name} ansehen`,
    closeDrawer: "Details schliessen",
    profileHeading: "Profil",
    emailLabel: "E-Mail",
    appliedLabel: "Eingegangen",
    timelineHeading: "Stufenverlauf",
    timelineEntered: (date) => `Eingetreten ${date}`,
    timelineExited: (date) => `Verlassen ${date}`,
    notesHeading: "Notizen",
    notesEmpty: "Noch keine Notizen.",
    addNote: "Notiz hinzufügen",
    notePlaceholder: "Notiz schreiben",
    deleteNote: "Notiz löschen",
    noteDeleted: "Notiz gelöscht.",
    undoDeleteNote: "Rückgängig",
    noteRestored: "Notiz wiederhergestellt.",
    editNote: "Bearbeiten",
    editNoteLabel: "Notiz bearbeiten",
    saveNote: "Speichern",
    cancelNoteEdit: "Abbrechen",
    ratingLabel: "Bewertung",
    statsHeading: "Pipeline-Kennzahlen",
    statsConversion: "Conversion",
    statsMedian: "Median der Tage in der Stufe",
    statsRoles: "Bewerbungen nach Rolle",
    statsReached: (count) => (count === 1 ? "1 erreicht" : `${count} erreicht`),
    statsConversionOf: (pct) => `${pct}% der vorherigen Stufe`,
    statsMedianDays: (days) => (days === 1 ? "1 Tag" : `${days} Tage`),
    statsNoMedian: "Noch keine Werte",
    statsTotal: (count) =>
      count === 1 ? "1 Bewerbung insgesamt" : `${count} Bewerbungen insgesamt`,
    graphqlNote:
      "Board-Änderungen laufen über ein GraphQL-Schema im Browser. Es gibt keinen Server.",
  },
};

const interviewEn = {
  heading: "Interviews",
  upcoming: "Upcoming interviews",
  history: "Earlier interviews",
  add: "Add interview",
  edit: "Edit interview",
  cancel: "Cancel interview",
  discard: "Discard changes",
  save: "Save interview",
  saveAnyway: "Save interview anyway",
  date: "Date",
  time: "Start time",
  duration: "Duration (minutes)",
  note: "Interviewer or location (optional)",
  localTime: "Times are in your local time zone.",
  invalidDate: "Enter a valid date.",
  invalidTime: "Enter a valid start time.",
  invalidDuration: "Enter a whole number of minutes from 1 to 1440.",
  none: "No interviews scheduled.",
  noUpcoming: "No upcoming interviews.",
  closed: "This applicant is hired or rejected. Their interviews are kept as earlier records.",
  minutes: "min",
  warning:
    "This interview overlaps with an interview for another applicant. You can still save it.",
};

export const INTERVIEW_STRINGS: Record<LocaleName, typeof interviewEn> = {
  en: interviewEn,
  de: {
    heading: "Vorstellungsgespräche",
    upcoming: "Anstehende Vorstellungsgespräche",
    history: "Frühere Vorstellungsgespräche",
    add: "Vorstellungsgespräch hinzufügen",
    edit: "Vorstellungsgespräch bearbeiten",
    cancel: "Vorstellungsgespräch absagen",
    discard: "Änderungen verwerfen",
    save: "Vorstellungsgespräch speichern",
    saveAnyway: "Trotzdem speichern",
    date: "Datum",
    time: "Startzeit",
    duration: "Dauer (Minuten)",
    note: "Gesprächspartner oder Ort (optional)",
    localTime: "Die Zeiten entsprechen Ihrer lokalen Zeitzone.",
    invalidDate: "Geben Sie ein gültiges Datum ein.",
    invalidTime: "Geben Sie eine gültige Startzeit ein.",
    invalidDuration: "Geben Sie eine ganze Minutenzahl von 1 bis 1440 ein.",
    none: "Keine Vorstellungsgespräche geplant.",
    noUpcoming: "Keine anstehenden Vorstellungsgespräche.",
    closed:
      "Diese Person wurde eingestellt oder abgelehnt. Ihre Vorstellungsgespräche bleiben als frühere Einträge erhalten.",
    minutes: "Min.",
    warning:
      "Dieses Vorstellungsgespräch überschneidet sich mit einem Gespräch einer anderen Person. Sie können trotzdem speichern.",
  },
};
