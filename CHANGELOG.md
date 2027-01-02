# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] - 2027-01-02

Tact Motion (Ink) becomes the public flagship of the monorepo, with a single root entry point, standalone styles, and broader framework support.

### Added

- **Root Ink entry point** — `@tact-kit/motion` now exports all 29 Ink controls and their types directly by name. The package also exposes `@tact-kit/motion/controls`, `@tact-kit/motion/engine`, `@tact-kit/motion/styles.css`, and the `@tact-kit/motion/controls.css` compatibility alias. Every entry point starts with `"use client"` and avoids `export *` inside the client boundary.
- **Standalone Light/Dark CSS** — `styles.css` is now a complete, standalone stylesheet with explicit light and dark fallbacks for every token, zero-specificity `:where()` defaults, `prefers-color-scheme`, `.dark` / `.light`, `[data-theme]`, and `color-scheme` support. It bridges to Tailwind/shadcn tokens when present and never depends on `@tact-kit/ui`.
- **React 18 & 19 and Next.js App Router support** — compatibility fixes across refs, controlled state, event handlers, and `useId`, verified by a new cold-install gate that builds fresh Vite + React 18, Vite + React 19, and Next.js 15 App Router consumers from the packed tarball.
- **shadcn Ink registry** — the generated registry now includes `ink-engine`, `ink-styles`, and one `ink-*` item per control, so controls can be copied with the shadcn CLI without installing the npm package.
- **Behavioral test suite and cold-install gate** — added Vitest + happy-dom tests covering exports, ref forwarding, handler composition, controlled/uncontrolled state, accessibility attributes, keyboard navigation, reduced motion, SSR isolation, and StrictMode cleanup. Added `pnpm verify:cold-install` to inspect the packed tarball and verify real consumer builds.
- **Measured bundle sizes** — added `pnpm --filter @tact-kit/motion size` and documented per-control gzip sizes in the README catalog.

- **Five new controls** — `Select`, `Slider`, `Rating`, `PinInput`, and `Stepper`, plus `DisclosureGroup` for an accordion. In each one Ink causes the result: a crown that changes heads, a hug at the end of a slider, stars that react as a group, Inks that keep a code secret, and a number that he eats.
- **Pixel stages and faceless bodies in the engine** — a `Scene` with `high = 0` works in CSS pixels for a control whose height changes, `Ink.awake` hides the face, and `InkShape` accepts another body.

### Changed

- `Disclosure` is now a minimal card. Its plus becomes two eyes while you use it, and its lower edge opens like liquid.
- Consolidated `@tact-kit/motion` around the Ink control system and aligned the root package description, keywords, repository metadata, and homepage.
- Upgraded the registry generator to bundle matching CSS and source files into single `@tact-kit/ui` items and to ship the shared Ink engine and styles for `@tact-kit/motion`.
- Updated `@tact-kit/ui` build configuration for strict declaration output and verified its coexistence with Tact Motion as an optional companion package.

### Fixed — six audit bug fixes

- `DeleteButton` now preserves combining diacritics (for example Vietnamese accents) and ZWJ emoji as whole graphemes, and no longer blocks the desktop right-click context menu.
- `PasswordField` now exposes `aria-pressed` and `aria-controls` on the reveal toggle, wires `aria-invalid` and `aria-describedby` for error and help text, and composes caller `onChange` / `onScroll` handlers.
- `Toaster` now uses an isolated server snapshot with no cross-request toast leakage, supports custom region and close labels, restores focus safely, and dismisses the latest toast with Escape.
- `Disclosure` now applies the real `inert` attribute and property to collapsed panels, including under React 18, so hidden controls leave the tab order.
- `Heading` and `RisingText` now reveal after a fallback delay when `IntersectionObserver` never fires, so text cannot stay invisible.
- `Tabs` now skips disabled tabs with arrow keys and blocks activation when the entire tab group is disabled; pointer and keyboard handlers compose with caller handlers across controls.

### Removed

- **Breaking:** removed the superseded experimental dot-control and contract modules (`Dot*`, `TactPress`, `WaterlineProgress`, `CopyDotButton`, `FocusDotToggle`, `HoldDotButton`, `contract`, `director`, `eyes`, and `moods`) as part of the consolidation on Ink.

## [0.5.1] - 2027-01-01

### Fixed

- `ActionButton` passes a `finish()` promise to `onAction` so a closing view can wait until the success or failure result was actually seen.
- `LoadMoreButton` calls `onFinished` after the loading motion completes, letting lists append rows only after the motion lands.
- A hidden `StatusBadge` no longer keeps displaying its previous word.

## [0.5.0] - 2027-01-01

### Added

- `DayNightSwitch` and `PlainSwitch` for compact theme and settings toggles.
- `TextField` with idle, checking, valid, and error states, plus `StatusBadge` for status lists.
- `Heading`, `RisingText`, `RollingText`, and `Highlight` for expressive, state-driven text.
- Separate `--tact-ink` and `--tact-ink-eyes` color settings so Ink can be themed independently of legacy dot controls.

### Fixed

- Kept Ink's eyes visible above the bedtime blanket in the day/night switch.
- Hid Ink's shadow properly when a control is not grounded.

## [0.4.0] - 2027-01-01

### Added

- Underline `Tabs` variant where Ink stands on the line, plus per-item `count` and `href` support.
- `Tabs` `tone="primary"` and custom color support through `--tact-motion-ink`.
- Self-contained box sizing so Ink controls no longer depend on a page reset.

## [0.3.0] - 2027-01-01

### Added

- Sixteen complete Ink controls under the new `@tact-kit/motion/controls` entry point with their own `controls.css` stylesheet.
- Ink character engine (`Scene`, `Ink`, spring scheduler) and shared renderer for expressive dots, stamps, spotlights, balloons, and text motion.

### Changed

- Established Ink controls as siblings of `@tact-kit/ui` rather than wrappers around Tact UI components.
- `@tact-kit/ui` version moved in lockstep with the release; no functional UI code changed.

## [0.2.0] - 2026-12-31

### Added

- `TactState` contract and state-driven motion primitives for React.
- Initial spring physics helpers, state director, mood definitions, and scheduler.
- First experimental dot controls (`DotActionButton`, `DotEmptyState`, `DotIndicator`, `DotLoader`, `DotSearchCompanion`, `DotTabRail`, `TactPress`, and related pieces).
- Motion slots in `@tact-kit/ui` for checkbox, disclosure, input, notice, status badge, and tabs.

### Changed

- Package names moved to `@tact-kit/ui` and `@tact-kit/motion`.

[Unreleased]: https://github.com/nghson2812/tact-kit/compare/v0.5.1...HEAD
[0.5.1]: https://github.com/nghson2812/tact-kit/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/nghson2812/tact-kit/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/nghson2812/tact-kit/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/nghson2812/tact-kit/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/nghson2812/tact-kit/compare/v0.1.2...v0.2.0
