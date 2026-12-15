# Learning notes

Short explanations of the ideas this project actually uses, and why they matter. Each one points at a file.

## Drag and drop is not enough on its own

Native HTML5 drag and drop moves a card between columns, but it is a pointer gesture. A keyboard or screen-reader user never gets a `drop` event. So every card also has a labelled `<select>` that calls the same `moveApplicant` function. The drag path and the select path share one rule set: rejected needs a reason, hired cannot be moved, and an already-current stage is a no-op.

The drag payload is only the applicant id (`application/x-applicant-id`). The board does not trust a blob of applicant JSON from the pointer. When the drop would reject someone, the UI opens the reason dialog instead of moving first and asking later.

See `src/lib/dnd.ts`, `src/components/ApplicantCard.tsx`, `src/components/Column.tsx`, `src/domain/moves.ts` and `src/test/moves.ui.test.tsx`.

## Zod sits at the boundary, not in the middle of the UI

The hiring rules are ordinary TypeScript functions. Zod is reserved for data that crosses a boundary: the seed applicants, anything read back from `localStorage`, and the theme, motion and locale preferences. If the stored board is missing, truncated or the wrong shape, the app falls back to a fresh seed instead of crashing mid-render. The same idea applies to a preference that has an unknown value: it is ignored and a safe default is used (Graphite, static, English).

Keeping the parse at the edge means the React tree can treat an `Applicant` as already valid. Tests cover both the happy parse and the corrupt-storage path.

See `src/domain/schemas.ts`, `src/lib/storage.ts` and `src/test/storage.test.ts`.

## Filters belong in the URL

Search, role, rating and sort are not only React state. They are written to the query string with `history.replaceState`, and they are read back when the page loads. A view can be bookmarked or sent to someone else, and a refresh does not reset the filters. Unknown or empty params fall back to the defaults, so a hand-edited URL cannot break the board.

The filter helpers are pure (`parseFilters`, `serializeFilters`, `matchesFilters`, `sortApplicants`). The toolbar only renders them. That keeps the shareable URL honest and easy to test without mounting the whole app.

See `src/lib/filters.ts`, `src/components/Toolbar.tsx` and `src/test/filters.test.ts`.

## Why `minmax(0, 1fr)` and not `1fr`

The board used to be a flex row whose columns had `flex: 1 0 16rem` and `min-width: 16rem`. Six stages at 16rem, plus gaps, need about 1600px, but the page was capped at 72rem (1152px). So the columns could not shrink, and the board showed four stages and a sliver of a fifth on every desktop width.

The fix turns the board into a grid and, from 72rem up, sets `grid-template-columns: repeat(var(--stage-count), minmax(0, 1fr))`. `Board.tsx` writes `--stage-count` from `STAGES.length`, so adding a stage keeps the columns even without touching the CSS. The page cap also went up to 100rem, so wide screens give the columns more room instead of leaving empty margins.

`1fr` is shorthand for `minmax(auto, 1fr)`. The `auto` minimum is the track's min-content size: the widest thing inside that cannot wrap, such as a long name, a `<select>` or a button. If that is wider than an equal share, the track grows past its share and pushes the later columns out of view. This is the min-content trap. `minmax(0, 1fr)` sets the minimum to 0, so every track gets exactly the same share and long content wraps inside its column. Flex items have the same default (`min-width: auto`), which is why `.board-column` now says `min-width: 0`.

Below 72rem, six equal columns would be too narrow to read, so the board goes back to sideways scrolling on purpose. The columns are `min(16rem, 78%)` wide, which leaves a slice of the next stage visible as a scroll hint, and `scroll-snap-type: x proximity` helps a swipe land on a column.

One hidden trap: the visually hidden labels inside cards (`<span class="sr-only">`, `position: absolute`) were positioned against the page, not the board, because no ancestor was positioned. On narrow screens they sat at their place in the scrolled-away columns and made the whole page scroll sideways. `position: relative` on `.board` makes the board their containing block, so they stay inside its scroll area.

See `src/index.css` (`.board`), `src/components/Board.tsx` and `src/test/board-columns.test.tsx`.

## An accessibility check that runs with the tests (APP-14)

`src/test/a11y.test.tsx` runs axe-core in jsdom on the board, with the detail drawer open and with the reject-reason dialog open. It uses the tags wcag2a, wcag2aa and wcag21aa.

jsdom has no layout, so axe cannot judge colour contrast there. That one rule is switched off. Every other rule runs, and none is switched off to make the test pass. On 15.12.2026 axe found no violations in these three states. To show the check can fail, an `<img>` without `alt` was added to the page once: the test then reported `image-alt (critical)`.

The failure message names the rule and the selector of each problem. Lesson: a unit test checks what the app does; axe checks how the page is described to assistive technology. Both belong in the same `npm test`.

## A real browser checks for sideways scrolling in CI (APP-15)

jsdom does not measure anything, so "no sideways scroll at 390 px" cannot be tested by the unit tests. `scripts/e2e-overflow.mjs` starts `vite preview`, opens the built app with `playwright-core` and the Chrome that GitHub's runners already have, and checks `documentElement.scrollWidth <= clientWidth` at 1280 and 390 px on the board, with the detail drawer open and with the reset confirm dialog open, in Khaki (light) and Graphite (dark): 12 checks. It runs as its own `e2e` job in `deploy.yml`, and the deploy job still depends only on `ci`.

A check that has never failed may check nothing. With `.board { min-width: 1500px; }` added to the CSS, the script reported the overflow at both widths, and the line was removed again. Run locally with `npm run build && npm run e2e`.
