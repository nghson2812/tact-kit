/** Guards shared by the shell's keyboard shortcuts: Ctrl+B and Ctrl+K. */

/** True when the owner types in a field or in editable content. */
export function isEditing(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return Boolean(
    target.closest('input, textarea, select, [contenteditable="true"]'),
  );
}

/** True when a dialog or an alert dialog is open. */
export function hasOpenDialog() {
  return Boolean(
    document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
    ),
  );
}
