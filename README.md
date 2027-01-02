# Tact Motion (Ink)

[![npm version](https://img.shields.io/npm/v/@tact-kit/motion?style=flat-square&label=%40tact-kit%2Fmotion&color=cb3837&logo=npm)](https://www.npmjs.com/package/@tact-kit/motion)
[![gzipped size](https://img.shields.io/badge/gzip-10.3%20kB%20engine%20%2F%201.7%E2%80%936.1%20kB%20per%20control-0f766e?style=flat-square)](#the-29-control-catalog)
[![MIT license](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)](LICENSE)
[![CI](https://github.com/nghson2812/tact-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nghson2812/tact-kit/actions/workflows/ci.yml)

**29 zero-dependency, 240 Hz spring-physics tactile React controls — 0% idle CPU, instant state, accessible by default, React 18 & 19 + Next.js App Router ready.**

<img src="docs/tact-motion.png" alt="Tact Motion (Ink) — ten of the 29 spring-physics React controls" width="1200" />

Tact Motion is the open-source flagship of the `tact-kit` monorepo. Ink is a small character drawn with plain SVG and driven by real springs, and he operates every control in the library. Each control has a clear job: it changes state at once, gives tactile feedback, and then goes completely quiet.

No animation library. No Tailwind or Radix requirement. Just React.

## Why Tact Motion (Ink)

### 1. 240 Hz springs with 0% idle CPU

Every movement runs on a small fixed-step spring engine at 240 Hz through one shared, lazy `requestAnimationFrame` scheduler. When the last spring settles, the scheduler stops. Nothing ticks in the background between optional blinks, so a page full of resting controls consumes 0% idle CPU.

State is never held hostage by animation: the new value or label appears immediately, and the spring movement catches up to it. The package has zero runtime dependencies beyond a React peer.

### 2. Standalone CSS, a shadcn/Tailwind bridge, and dual distribution

The stylesheet is complete on its own. Import one CSS file and every control has light and dark theme fallbacks, with no undefined tokens and no Tailwind build step required. When Tailwind or shadcn/ui tokens are present (`--background`, `--foreground`, `--primary`, `--card`, `--border`, `--radius`, and friends), the controls pick them up automatically; you can also override any `--tm-*` token directly.

Install the whole npm package, or copy one control at a time with the shadcn CLI. The registry includes the shared `ink-engine` and `ink-styles` items, so a copied control works without installing the package.

### 3. Accessible by default

- **Reduced motion parity** — with `prefers-reduced-motion: reduce` or `<html data-motion="reduced">`, springs snap to their final pose and CSS animations resolve immediately. Nothing important is only communicated by movement.
- **44px touch targets** — controls default to 44px on touch, step down to 32px for a desktop mouse, and offer a 52px `large` size.
- **Diacritic-safe text** — text animation uses grapheme segmentation (`Intl.Segmenter`, with a fallback) so Vietnamese combining diacritics, accents, and ZWJ emoji stay whole instead of being torn into stray marks.
- **Keyboard and screen reader support** — native semantics, focus-visible rings, composed user handlers, live status announcements, and real `inert` handling on collapsed content.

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

export function SaveButton() {
  return <ActionButton onAction={async () => save()}>Save changes</ActionButton>;
}
```

For Next.js App Router, import the controls in a Client Component and import `@tact-kit/motion/styles.css` from your root layout or global stylesheet. Every package entry point starts with `"use client"`.

## The 29-Control Catalog

Sizes are measured from the compiled ESM build with gzip level 9 and exclude the shared engine.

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

\* `Heading`, `RisingText`, `RollingText`, and `Highlight` ship from one shared `text` module (2.58 kB gzip total), not four separate payloads. The shared engine is 10.26 kB gzip and the standalone stylesheet is 13.10 kB gzip. Reproduce these numbers with `pnpm --filter @tact-kit/motion build` and `pnpm --filter @tact-kit/motion size`.

## Install Paths

| Import | What you get |
| --- | --- |
| `@tact-kit/motion` | All 29 controls and their types from the root entry point. Recommended for apps. |
| `@tact-kit/motion/controls` | The same controls from the controls entry point. |
| `@tact-kit/motion/engine` | `Scene`, `Ink`, `useScene`, spring helpers, the scheduler, reduced-motion helpers, and DOM utilities for building your own Ink controls. |
| `@tact-kit/motion/styles.css` | The complete standalone stylesheet. |
| `@tact-kit/motion/controls.css` | Compatibility alias that re-exports `styles.css`. |

### Copy controls with the shadcn CLI

Each Ink control is available as its own shadcn registry item. Copying a control also pulls `ink-engine` and `ink-styles` automatically.

```sh
npx shadcn add https://nghson2812.github.io/tact-kit/r/ink-action-button.json
npx shadcn add https://nghson2812.github.io/tact-kit/r/ink-switch.json
```

Browse every item in the registry index at `https://nghson2812.github.io/tact-kit/r/registry.json`. The registry serves both the Ink controls (`ink-*`) and the companion `@tact-kit/ui` primitives.

## Themes and Tokens

Import the stylesheet once:

```css
@import "@tact-kit/motion/styles.css";
```

The default theme follows `prefers-color-scheme`, `.dark`, `[data-theme="dark"]`, and `color-scheme`. Light overrides are available through `.light` and `[data-theme="light"]`. Override any token on `:root` or a wrapper; all base tokens use zero-specificity `:where()` selectors.

```css
:root {
  --tm-accent: oklch(0.62 0.19 255);
  --tm-radius: 0.75rem;
}
```

See the [`@tact-kit/motion` package README](packages/tact-motion/README.md) for the complete token list, size tiers, and behavior notes.

Reduced motion mirrors the operating system setting and can also be forced for testing or user preference:

```html
<html data-motion="reduced">
```

## Compatibility

- **React 18 & 19** — `react >=18` is the only peer dependency. Controlled and uncontrolled state, refs, and event handlers work across both versions.
- **Next.js App Router ready** — every public entry point starts with `"use client"` and avoids `export *` inside client boundaries. The cold-install gate builds fresh Vite + React 18, Vite + React 19, and Next.js 15 App Router apps from the packed tarball.
- **Browsers** — modern evergreen browsers. `color-mix()` and `light-dark()` have solid fallbacks, and forced-colors mode is supported.
- **No app assumptions** — the controls accept your labels, state, and tokens; nothing is tied to a specific router, icon set, or design system.

## Optional Companion: `@tact-kit/ui`

Need Radix-powered dialogs, menus, a command palette, tables, or layout primitives alongside Ink? [`@tact-kit/ui`](packages/tact-ui/README.md) is an optional companion package in the same monorepo. It provides Radix UI + Tailwind CSS v4 primitives and patterns, distributed through npm and this same shadcn registry.

```sh
npm install @tact-kit/ui @tact-kit/motion
```

`@tact-kit/ui` is never required by Tact Motion. When you use both, share the same design tokens and import both stylesheets once.

## Development

```sh
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm verify:cold-install
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and see [CHANGELOG.md](CHANGELOG.md) for release history.

## Community

- [Contributing guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md)
- [GitHub Issues](https://github.com/nghson2812/tact-kit/issues)

## Attribution

Tact Motion is built with gratitude on the shoulders of generous open-source work:

- **[moody](https://moody-ball.pages.dev/) by [nicorvn](https://github.com/nicorvn) (`nicorvn/moody`)** — thank you for showing how much warmth, humor, and personality a tiny spring-driven character can carry. Ink's expressive face and tactile character are inspired by moody (MIT License).
- **[shadcn/ui](https://ui.shadcn.com)** — thank you for making component registries and design-token conventions approachable. Our registry format and CSS token bridge follow shadcn/ui conventions; `packages/tact-ui/src/sidebar.tsx` is adapted from shadcn/ui's sidebar (MIT License).

## License

[MIT](LICENSE) © 2026 nghson2812.
