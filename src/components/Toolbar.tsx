import type { RefObject } from "react";
import { ROLE_IDS } from "../domain/schemas";
import { activeFilterCount, parseWaiting } from "../lib/filters";
import type { BoardFilters, SortKey } from "../lib/filters";
import type { UIStrings } from "../lib/i18n";

interface Props {
  filters: BoardFilters;
  onChange: (filters: BoardFilters) => void;
  strings: UIStrings;
  onCopySummary?: () => void;
  onDownloadSummary?: () => void;
  onOpenShortcuts?: () => void;
  searchRef?: RefObject<HTMLInputElement | null>;
  onClearFilters?: () => void;
}

export function Toolbar({
  filters,
  onChange,
  strings,
  onCopySummary,
  onDownloadSummary,
  onOpenShortcuts,
  searchRef,
  onClearFilters,
}: Props) {
  const activeCount = activeFilterCount(filters);
  return (
    <div className="toolbar" role="search">
      <label className="toolbar-field toolbar-search">
        <span>{strings.search}</span>
        <input
          ref={searchRef}
          type="search"
          value={filters.query}
          onChange={(event) => onChange({ ...filters, query: event.target.value })}
          placeholder={strings.searchPlaceholder}
        />
      </label>
      <label className="toolbar-field">
        <span>{strings.filterRole}</span>
        <select
          value={filters.roleId}
          onChange={(event) =>
            onChange({
              ...filters,
              roleId:
                event.target.value === "all"
                  ? "all"
                  : (event.target.value as BoardFilters["roleId"]),
            })
          }
        >
          <option value="all">{strings.filterAll}</option>
          {ROLE_IDS.map((id) => (
            <option key={id} value={id}>
              {strings.roleLabel[id]}
            </option>
          ))}
        </select>
      </label>
      <label className="toolbar-field">
        <span>{strings.filterRating}</span>
        <select
          value={filters.rating === "all" ? "all" : String(filters.rating)}
          onChange={(event) =>
            onChange({
              ...filters,
              rating:
                event.target.value === "all"
                  ? "all"
                  : (Number(event.target.value) as 1 | 2 | 3 | 4 | 5),
            })
          }
        >
          <option value="all">{strings.filterAll}</option>
          {([1, 2, 3, 4, 5] as const).map((value) => (
            <option key={value} value={value}>
              {strings.rating(value)}
            </option>
          ))}
        </select>
      </label>
      <label className="toolbar-field">
        <span>{strings.filterWaiting}</span>
        <select
          value={String(filters.waiting)}
          onChange={(event) => onChange({ ...filters, waiting: parseWaiting(event.target.value) })}
        >
          <option value="all">{strings.filterAll}</option>
          <option value="7">{strings.filterWaiting7}</option>
          <option value="14">{strings.filterWaiting14}</option>
        </select>
      </label>
      <label className="toolbar-field">
        <span>{strings.sortBy}</span>
        <select
          value={filters.sort}
          onChange={(event) => onChange({ ...filters, sort: event.target.value as SortKey })}
        >
          <option value="name">{strings.sortName}</option>
          <option value="rating">{strings.sortRating}</option>
          <option value="days">{strings.sortDays}</option>
          <option value="applied">{strings.sortApplied}</option>
          <option value="applied-oldest">{strings.sortAppliedOldest}</option>
        </select>
      </label>
      {onClearFilters && activeCount > 0 && (
        <button type="button" className="button toolbar-clear-btn" onClick={onClearFilters}>
          {strings.clearFilters}{" "}
          <span className="filter-count-badge" aria-label={strings.activeFilters(activeCount)}>
            {activeCount}
          </span>
        </button>
      )}
      <button type="button" className="btn toolbar-print-btn" onClick={() => window.print()}>
        {strings.printBoard}
      </button>
      {onCopySummary && (
        <button type="button" className="btn toolbar-copy-btn" onClick={onCopySummary}>
          {strings.copySummary}
        </button>
      )}
      {onDownloadSummary && (
        <button type="button" className="btn toolbar-download-md-btn" onClick={onDownloadSummary}>
          {strings.downloadSummary}
        </button>
      )}
      {onOpenShortcuts && (
        <button type="button" className="btn toolbar-shortcuts-btn" onClick={onOpenShortcuts}>
          {strings.shortcutsButton}
        </button>
      )}
    </div>
  );
}
