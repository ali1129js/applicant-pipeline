import { useId, useRef } from "react";
import { useFocusTrap } from "../hooks/useFocusTrap";
import type { UIStrings } from "../lib/i18n";
import { SHORTCUTS } from "../lib/shortcuts";

interface Props {
  strings: UIStrings;
  onClose: () => void;
}

export function ShortcutsDialog({ strings, onClose }: Props) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true, onClose);

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>{strings.shortcutsTitle}</h2>
        <dl className="shortcuts-list">
          {SHORTCUTS.map((item) => (
            <div key={item.id} className="shortcuts-row">
              <dt>
                <kbd>{item.key}</kbd>
              </dt>
              <dd>{strings.shortcutDesc[item.id]}</dd>
            </div>
          ))}
        </dl>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>
            {strings.shortcutsClose}
          </button>
        </div>
      </div>
    </div>
  );
}
