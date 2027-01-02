# Tact Motion (Ink)

[![npm version](https://img.shields.io/npm/v/@tact-kit/motion?style=flat-square&label=%40tact-kit%2Fmotion&color=cb3837&logo=npm)](https://www.npmjs.com/package/@tact-kit/motion)
[![gzipped size](https://img.shields.io/badge/gzip-10.3%20kB%20engine%20%2F%201.7%E2%80%936.1%20kB%20per%20control-0f766e?style=flat-square)](#the-29-control-catalog)
[![MIT license](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)](LICENSE)
[![CI](https://github.com/nghson2812/tact-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nghson2812/tact-kit/actions/workflows/ci.yml)

**29 zero-dependency, 240 Hz spring-physics tactile React controls — 0% idle CPU, instant state, accessible by default, React 18 & 19 + Next.js App Router ready.**

`@tact-kit/motion` is the npm package for **Tact Motion (Ink)**, the open-source flagship of the `tact-kit` monorepo. Ink is a small SVG character driven by real springs, and he operates every control in the library.

<img src="https://raw.githubusercontent.com/nghson2812/tact-kit/main/docs/tact-motion.png" alt="Tact Motion (Ink) — ten of the 29 spring-physics React controls" width="1200" />

No animation library, no Tailwind requirement, no Radix requirement, and no runtime dependencies beyond React.

## Why Tact Motion (Ink)

### 1. 240 Hz springs with 0% idle CPU

Each control owns a small scene of damped springs integrated at a fixed 1/240 s step. One shared, lazy `requestAnimationFrame` scheduler wakes only while something is actually moving, then stops completely. A resting control uses 0% idle CPU between optional blinks.

State changes immediately; movement follows and never delays the result. `Scene` supports cues, wall and floor collisions, secondary motion, and a reduced-motion path that snaps every spring to its target.

### 2. Standalone CSS + shadcn/Tailwind bridge + dual distribution

`styles.css` is a complete stylesheet with explicit light and dark fallbacks for every token. It never resolves to an undefined value, so it works in a fresh app with no Tailwind, shadcn/ui, or `@tact-kit/ui` installed. When shadcn/Tailwind tokens are present, the controls bridge to them automatically, and any `--tm-*` token can be overridden on `:root` or a wrapper.

You can install the npm package or copy an individual control through the shadcn CLI. Copied items pull `ink-engine` and `ink-styles` with them, so the registry path needs no npm install of `@tact-kit/motion`.

### 3. Accessible by default

- **Reduced-motion parity** — `prefers-reduced-motion: reduce` and `<html data-motion="reduced">` both show the final pose immediately; CSS animations and transitions resolve without motion.
- **44px touch targets** — the default control height is 44px on touch, 32px for a fine pointer at desktop widths, and 52px with `size="large"`.
- **Diacritic-safe text** — `DeleteButton` and the exported `segmentGraphemes` helper use `Intl.Segmenter` (with a safe fallback) so Vietnamese combining diacritics and ZWJ emoji stay whole.
- **Keyboard, focus, and screen readers** — native elements and ARIA roles, composed user event handlers, focus-visible outlines, live status regions, real `inert` on collapsed panels, and forced-colors support.

## Quick Start

```sh
npm install @tact-kit/motion
# or copy one control with the shadcn CLI (no package install needed)
npx shadcn add https://nghson2812.github.io/tact-kit/r/ink-action-button.json
# then import "@tact-kit/motion/styles.css" once in your app entry
# and render <ActionButton onAction={...}>…</ActionButton>
```

```tsx
import { ActionButton } from "@tact-kit/motion";
import "@tact-kit/motion/styles.css";

export function SaveButton() {
  return <ActionButton onAction={async () => save()}>Save changes</ActionButton>;
}
```

All public entry points include `"use client"`, so they can be imported directly from a Next.js App Router Client Component. Import the stylesheet from `app/layout.tsx` or your global CSS entry.

## The 29-Control Catalog

Sizes are compiled ESM, gzip level 9, and exclude the shared engine.

| Job | Control | What Ink does | Gzipped JS |
| --- | --- | --- | --- |
| Act | `ActionButton` | Rides a rubber stamp and pounds it while async work runs, then prints success or failure. `finish()` lets a view change wait until the result was seen. | 3.58 kB |
| Act | `CopyButton` | Pulls himself out and bursts into pieces on copy, with `Copied` and failure states announced to assistive tech. | 2.87 kB |
| Act | `DeleteButton` | Hold to delete: Ink shoves the words out, then offers an undo state. Diacritics and ZWJ emoji stay intact. | 3.67 kB |
| Act | `LoadMoreButton` | Opens a hole under the button and fishes older items up. Calls `onFinished` after the motion is seen. | 4.94 kB |
| Choose | `Switch` | Naps when off and throws himself across the track when on. Supports drag, keyboard, and forms. | 1.79 kB |
| Choose | `PlainSwitch` | A faceless drop of ink for settings and lists where a face in every row is too much. | 1.73 kB |
| Choose | `DayNightSwitch` | Sets as the sun behind a hill and rises as the moon; on means dark mode. | 2.58 kB |
| Choose | `Checkbox` | Ink hops through the check or strike-through path, keeping a real checkbox input underneath. | 4.05 kB |
| Choose | `Tabs` | Ink becomes the chosen pill tab, or stands on the line in the underline variant. Supports counts, links, and arrow keys. | 6.15 kB |
| Choose | `Disclosure` | A quiet card. Point at it and the plus becomes two eyes; open it and the lower edge sags open like liquid. `DisclosureGroup` moves a list as one. Closed content is truly `inert`. | 4.17 kB |
| Choose | `Select` | The current choice wears a crown. The option you point at looks up at it; choose it and the crown flies over. Full keyboard support and disabled options. | 4.91 kB |
| Choose | `Slider` | Ink is the thumb, and a smaller Ink waits at the end. They hug at the maximum and stretch apart when you pull back. | 4.47 kB |
| Choose | `Rating` | The stars react as a group: one is lonely, two look at each other, and a full row does a stadium wave. | 3.11 kB |
| Enter | `TextField` | Ink peeks over the field edge and walks beside the caret, with idle, checking, valid, and error states. | 2.79 kB |
| Enter | `SearchField` | Dives under the field with a magnifier, surfaces with results, and clears with Escape. | 3.76 kB |
| Enter | `PasswordField` | Closes his eyes while hidden, then opens them and switches on a flashlight to show the password. | 3.03 kB |
| Enter | `FileUpload` | Catches dropped files in a basket and lifts them in a rocket as upload progress grows. | 4.68 kB |
| Enter | `PinInput` | An Ink with shut eyes covers each digit. The row nods at a right code and shakes its heads at a wrong one. Supports paste and one-time codes. | 3.77 kB |
| Enter | `Stepper` | Ink holds the number. Plus feeds him a drop, minus takes one out, and at a limit he shakes his head. | 2.93 kB |
| Tell | `StatusBadge` | A faceless drop takes the shape of each status; when the words change, only the new word rolls in. | 1.90 kB |
| Tell | `Progress` | Ink stands on a slack line and bends it as progress fills, exposing `aria-valuetext` and completion. | 2.42 kB |
| Tell | `Loading` | Juggles three dots in the air while loading, then settles into a ready state. | 1.99 kB |
| Tell | `Notice` | Drops in and dresses for the tone of the message, using `role="alert"` for warnings and errors. | 2.04 kB |
| Tell | `EmptyState` | Searches an empty carton while a moth flutters past, with room for a title, explanation, and action. | 2.76 kB |
| Tell | `Toaster / toast` | Balloons up with Ink and a message; the balloon's air is the time left. Pauses on hover/focus, dismisses with Escape, and keeps SSR snapshots isolated. | 4.73 kB |
| Write | `Heading` | Words rise in order when the heading enters view and the full stop drops in after them. Reveals safely if observers are unavailable. | 2.58 kB * |
| Write | `RisingText` | The same rise-and-drop movement inside a title you already have, preserving its font and markup. | 2.58 kB * |
| Write | `RollingText` | Numbers and short strings roll in place; only changed characters move, and numbers roll in the right direction. | 2.58 kB * |
| Write | `Highlight` | Draws a marker stroke under important words when they enter view, in primary, success, or warning tone. | 2.58 kB * |

\* `Heading`, `RisingText`, `RollingText`, and `Highlight` share one `text` module (2.58 kB gzip total). The shared engine is 10.26 kB gzip and the standalone stylesheet is 13.10 kB gzip. Run `pnpm --filter @tact-kit/motion build && pnpm --filter @tact-kit/motion size` to reproduce the measurements.

## Installation and Entry Points

### npm package

```sh
npm install @tact-kit/motion
```

| Import | Purpose |
| --- | --- |
| `@tact-kit/motion` | All 29 controls and types from the root entry point; recommended for apps. |
| `@tact-kit/motion/controls` | The same controls, exported from the controls entry point. |
| `@tact-kit/motion/engine` | `Scene`, `Ink`, `useScene`, `useFinish`, `prefersReduced`, spring helpers, scheduler helpers, media helpers, and DOM utilities. |
| `@tact-kit/motion/styles.css` | Complete standalone stylesheet. |
| `@tact-kit/motion/controls.css` | Compatibility alias that re-exports `styles.css`. |

### shadcn registry

```sh
npx shadcn add https://nghson2812.github.io/tact-kit/r/ink-action-button.json
npx shadcn add https://nghson2812.github.io/tact-kit/r/ink-search-field.json
```

Every Ink item depends on `ink-engine` and `ink-styles`, and controls that share an internal module pull it automatically. Browse the full index at `https://nghson2812.github.io/tact-kit/r/registry.json`.

```tsx
import { Switch } from "@tact-kit/motion";

<Switch checked={on} onCheckedChange={setOn} aria-label="Daily summary" />;
```

## Styling and Tokens

Import the stylesheet once in your app's CSS entry:

```css
@import "@tact-kit/motion/styles.css";
```

The stylesheet provides explicit light and dark fallbacks and responds to:

- `prefers-color-scheme: dark`
- `.dark` and `.light` classes
- `[data-theme="dark"]` and `[data-theme="light"]`
- native `color-scheme` (with `light-dark()` guarded by `@supports`)

Override tokens on `:root` or any wrapper element. Base defaults use `:where()` so they have zero specificity.

| Token | Role |
| --- | --- |
| `--tm-accent` | Main action fill, progress fill, and highlight color |
| `--tm-accent-foreground` | Text, ticks, and eyes on `--tm-accent` |
| `--tm-ink` | Ink body color (also honors `--tact-ink`) |
| `--tm-ink-eyes` | Ink eye color (also honors `--tact-ink-eyes`) |
| `--tm-surface` | Card, field, and popover-level surface |
| `--tm-surface-subtle` | Recessed or muted surface |
| `--tm-track` | Switch, tab, and slider track |
| `--tm-border` | Control borders and dividers |
| `--tm-ring` | Keyboard focus ring and text caret |
| `--tm-text` | Primary text color |
| `--tm-text-muted` | Secondary text, hints, and placeholders |
| `--tm-danger` | Destructive fill and error state |
| `--tm-success` | Success fill and completed state |
| `--tm-warning` | Warning fill and repaired-item illustrations |
| `--tm-radius` | Control corner radius (defaults to shadcn `--radius`) |
| `--tm-radius-pill` | Full pill radius (defaults to `9999px`) |

### Tailwind and shadcn bridge

No Tailwind setup is required. When Tailwind v4 or shadcn/ui tokens exist, the controls read them as optional bridges: `--background`, `--foreground`, `--card`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--muted`, `--muted-foreground`, `--accent`, `--border`, `--input`, `--ring`, `--destructive`, `--success`, `--warning`, `--radius`, `--font-sans`, and `--font-mono`.

```tsx
import { Tabs } from "@tact-kit/motion";

<Tabs
  label="Project views"
  tone="primary"
  items={[
    { name: "Overview", value: "overview" },
    { name: "Activity", value: "activity", count: 12 },
    { name: "Settings", value: "settings", href: "/settings" },
  ]}
/>;
```

`Tabs` supports the default round pill layout and `variant="underline"`. Use `tone="primary"` to follow the site accent, or set `--tact-ink` and `--tact-ink-eyes` on a container for a custom Ink color. `PlainSwitch`, `StatusBadge`, and the text controls have no face, which makes them suitable for dense lists and settings.

## Sizing, Motion, and Accessibility

- Default control height is `44px` for touch and `32px` for a desktop mouse; `size="large"` is `52px`.
- `Heading`, `RisingText`, `RollingText`, and `Highlight` reveal safely even if `IntersectionObserver` is missing, and resolve immediately for print or reduced motion.
- `prefers-reduced-motion: reduce` and `<html data-motion="reduced">` snap springs to their target and disable decorative CSS motion.
- Pointer gaze runs only on fine-pointer devices. Idle blinking uses a timer that wakes the scheduler only for the blink itself.
- `Scene` and the shared scheduler clean up listeners, observers, timers, and animation frames on unmount, including under React StrictMode.
- `Toaster` uses an isolated server snapshot and renders no shared server-side state, so React Server Components never leak toast messages between requests.

## React and Next.js Support

- Peer dependency: `react >=18` (tested with React 18 and React 19).
- All entry points begin with `"use client"` and use explicit named re-exports for Next.js App Router compatibility.
- `pnpm verify:cold-install` packs the package, inspects the tarball, and builds fresh Vite + React 18, Vite + React 19, and Next.js 15 App Router consumers from that tarball.

## Optional Companion: `@tact-kit/ui`

Need Radix-powered dialogs, menus, a command palette, tables, or layout primitives? [`@tact-kit/ui`](https://github.com/nghson2812/tact-kit/tree/main/packages/tact-ui) is an optional companion package in the same monorepo: Radix UI + Tailwind CSS v4 primitives and patterns, available on npm and through this same shadcn registry.

```sh
npm install @tact-kit/ui @tact-kit/motion
```

Tact Motion never requires `@tact-kit/ui`, and `@tact-kit/ui` never requires Tact Motion. When installed together, they share the same design tokens.

## Development

From the repository root:

```sh
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm verify:cold-install
```

From this package only:

```sh
pnpm --filter @tact-kit/motion build
pnpm --filter @tact-kit/motion test
pnpm --filter @tact-kit/motion size
```

See the root [CONTRIBUTING.md](https://github.com/nghson2812/tact-kit/blob/main/CONTRIBUTING.md), [Code of Conduct](https://github.com/nghson2812/tact-kit/blob/main/CODE_OF_CONDUCT.md), and [Security Policy](https://github.com/nghson2812/tact-kit/blob/main/SECURITY.md).

## Attribution

With warm thanks to the open-source work that shaped Tact Motion:

- **[moody](https://moody-ball.pages.dev/) by [nicorvn](https://github.com/nicorvn) (`nicorvn/moody`)** — Ink's expressive face and tactile character are inspired by moody's spring-driven personality (MIT License).
- **[shadcn/ui](https://ui.shadcn.com)** — our registry format and token conventions follow shadcn/ui (MIT License); `packages/tact-ui/src/sidebar.tsx` is adapted from shadcn/ui's sidebar.

## License

[MIT](LICENSE) © 2026 nghson2812.
