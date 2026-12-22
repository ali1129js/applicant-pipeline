# LEARN.md — Applicant Pipeline

A developer guide to how `applicant-pipeline` models hiring stages and transitions, executes an in-browser GraphQL schema, persists versioned backups, exports filtered CSVs, and verifies layout and accessibility.

## Architecture at a glance

- **Entry & shell:** [src/main.tsx](src/main.tsx), [src/App.tsx](src/App.tsx), [src/index.css](src/index.css), [src/styles/gloss.css](src/styles/gloss.css).
- **Board & UI components:**
  - [src/components/Board.tsx](src/components/Board.tsx), [src/components/Column.tsx](src/components/Column.tsx), [src/components/ApplicantCard.tsx](src/components/ApplicantCard.tsx) — Kanban board columns and draggable applicant cards.
  - [src/components/Toolbar.tsx](src/components/Toolbar.tsx) — search, stage/role filters, JSON backup export/import, and CSV export.
  - [src/components/StatsStrip.tsx](src/components/StatsStrip.tsx) — live stage counts and conversion summary.
  - [src/components/DetailDrawer.tsx](src/components/DetailDrawer.tsx), [src/components/ReasonDialog.tsx](src/components/ReasonDialog.tsx), [src/components/ConfirmDialog.tsx](src/components/ConfirmDialog.tsx) — applicant detail drawer, reject reason dialog, and confirmation modals.
- **Themes, motion & locale:** [src/theme/themes.ts](src/theme/themes.ts), [src/theme/ThemeSwitcher.tsx](src/theme/ThemeSwitcher.tsx), [src/theme/MotionToggle.tsx](src/theme/MotionToggle.tsx), [src/theme/LocaleToggle.tsx](src/theme/LocaleToggle.tsx), [src/lib/i18n.ts](src/lib/i18n.ts).

## Domain model, GraphQL & hooks

- **Domain logic:** [src/domain/schemas.ts](src/domain/schemas.ts) (Zod schemas), [src/domain/roles.ts](src/domain/roles.ts), [src/domain/moves.ts](src/domain/moves.ts) (allowed stage transitions), [src/domain/stats.ts](src/domain/stats.ts), [src/domain/seed.ts](src/domain/seed.ts), [src/domain/index.ts](src/domain/index.ts).
- **In-browser GraphQL:** [src/graphql/schema.ts](src/graphql/schema.ts) and [src/graphql/execute.ts](src/graphql/execute.ts) run queries and mutations locally against the pipeline state.
- **Hooks & helpers:** [src/hooks/useStoredState.ts](src/hooks/useStoredState.ts), [src/hooks/useFocusTrap.ts](src/hooks/useFocusTrap.ts), [src/lib/filters.ts](src/lib/filters.ts), [src/lib/dnd.ts](src/lib/dnd.ts), [src/lib/demo.ts](src/lib/demo.ts), [src/lib/types.ts](src/lib/types.ts).

## Backup, CSV export & safety checks

- **Versioned JSON backup (APP-17):** [src/lib/storage.ts](src/lib/storage.ts) validates and migrates saved board snapshots and supports export/import with confirmation. Verified in [src/test/backup.test.tsx](src/test/backup.test.tsx) and [src/test/storage.test.ts](src/test/storage.test.ts).
- **Filtered CSV export (APP-18):** [src/lib/csvExport.ts](src/lib/csvExport.ts) exports currently filtered applicants with RFC-4180 quoting and spreadsheet formula neutralization. Verified in [src/test/csvExport.test.tsx](src/test/csvExport.test.tsx).
- **Leak guard & overflow e2e (APP-15):** [scripts/leak-guard.mjs](scripts/leak-guard.mjs) checks against [scripts/deny-public.txt](scripts/deny-public.txt); [scripts/e2e-overflow.mjs](scripts/e2e-overflow.mjs) checks real-browser horizontal overflow in CI.

## Running checks & tests

```bash
npm run guard         # leak-guard scan
npm run lint          # ESLint
npm run format:check  # Prettier verification
npm run typecheck     # tsc -b
npm test              # Vitest suite (unit, UI, backup, CSV, axe a11y)
npm run build         # tsc -b && vite build
```

Key test suites:

- Domain & GraphQL: [src/domain/domain.test.ts](src/domain/domain.test.ts), [src/domain/stats.test.ts](src/domain/stats.test.ts), [src/graphql/execute.test.ts](src/graphql/execute.test.ts), [src/lib/filters.test.ts](src/lib/filters.test.ts).
- UI, persistence & exports: [src/test/App.test.tsx](src/test/App.test.tsx), [src/test/Board.test.tsx](src/test/Board.test.tsx), [src/test/board-columns.test.tsx](src/test/board-columns.test.tsx), [src/test/drawer.ui.test.tsx](src/test/drawer.ui.test.tsx), [src/test/filters.ui.test.tsx](src/test/filters.ui.test.tsx), [src/test/moves.ui.test.tsx](src/test/moves.ui.test.tsx), [src/test/persist.ui.test.tsx](src/test/persist.ui.test.tsx), [src/test/stats.ui.test.tsx](src/test/stats.ui.test.tsx), [src/test/backup.test.tsx](src/test/backup.test.tsx), [src/test/csvExport.test.tsx](src/test/csvExport.test.tsx).
- Theme & accessibility (APP-14): [src/test/theme.test.ts](src/test/theme.test.ts), [src/test/gloss-cascade.test.ts](src/test/gloss-cascade.test.ts), [src/test/a11y.test.tsx](src/test/a11y.test.tsx).
