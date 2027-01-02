## Summary

<!-- What changed, why, and which issue or proposal does it close? -->

Closes #

## What changed

<!-- Brief bullets for the reviewer: behavior, API, CSS, tests, docs. -->

## Verification

<!-- For visual changes, add Light/Dark screenshots or a short recording. -->

## Checklist

- [ ] Tests added or updated; `pnpm test` passes.
- [ ] `pnpm typecheck` passes.
- [ ] `pnpm build` passes (and `pnpm verify:cold-install` ran if packaging, exports, entry points, or CSS delivery changed).
- [ ] Reduced motion checked: `prefers-reduced-motion: reduce` and `html[data-motion="reduced"]` show the final state immediately.
- [ ] Light and Dark themes checked, including contrast and token overrides.
- [ ] Keyboard, focus, screen reader semantics, and 44px touch targets verified for UI changes.
- [ ] Public docs, catalog, sizes, and `CHANGELOG.md` updated when behavior or API changed.
- [ ] No generated `registry/` files were edited by hand.
