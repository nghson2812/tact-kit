# @tact-kit/motion

Brand-neutral spring-driven expressive dot controls for React.
It has no Tailwind, Radix, or application dependencies.

## Ink controls

Tact Motion is a sibling of Tact UI. `@tact-kit/motion/controls` has complete controls. A small character, Ink, operates most of them.
They do not wrap Tact UI controls. Use them beside each other.

| Job | Controls |
| --- | --- |
| Act | `ActionButton`, `CopyButton`, `DeleteButton`, `LoadMoreButton` |
| Choose | `Switch`, `PlainSwitch`, `DayNightSwitch`, `FocusSwitch`, `Checkbox`, `Tabs`, `Disclosure` |
| Enter | `TextField`, `SearchField`, `PasswordField`, `FileUpload` |
| Tell | `StatusBadge`, `Progress`, `Loading`, `Notice`, `EmptyState`, `Toaster` with `toast` |
| Write | `Heading`, `RisingText`, `RollingText`, `Highlight` |

- `PlainSwitch`, `StatusBadge`, and the text parts have no face. Use them in lists and settings.
- Ink shows in a `TextField` only while the field is active, or for a moment after an error.

```tsx
import { Switch } from "@tact-kit/motion/controls";
import "@tact-kit/motion/controls.css";

<Switch checked={on} onCheckedChange={setOn} aria-label="Daily summary" />;
```

- The controls use the Tact UI theme variables, such as `--foreground`, `--card`, `--primary-fill`, `--radius-pill`, and `--font-sans`. Define the same variables that Tact UI needs.
- Set `color-scheme` to `light` or `dark`. The style sheet uses `light-dark()` and relative colors, so it needs a browser from 2024 or later.
- The default size is as tall as a Tact UI control: 32px for a desktop mouse and 44px for touch. `size="large"` is 52px.
- `Tabs` has two looks. The default is a round row. `variant="underline"` has no border and puts Ink on the line. An item can have a `count` and an `href`.
- Ink has the color of the page text. Give `Tabs` the prop `tone="primary"` to use the main color of the site. For another color, set `--tact-motion-ink` and `--tact-motion-ink-eyes` on a container.
- State changes at once. The movement follows and never delays the result.
- Reduced motion shows the final pose directly. `data-motion="reduced"` on `<html>` does the same.
- A control at rest uses no animation frames between blinks.

## Install in a workspace

1. Add `"@tact-kit/motion": "workspace:*"` to your app `package.json`.
2. Import `@tact-kit/motion/styles.css` once in your app entry stylesheet.
3. Override any `--tact-motion-*` variable on `:root` or a wrapper container.

## CSS variables

| Variable | Role |
| --- | --- |
| `--tact-motion-accent` | Active dot and fill accent |
| `--tact-motion-accent-fg` | Text or eyes on `--tact-motion-accent` |
| `--tact-motion-surface` | Neutral button and thumb surface |
| `--tact-motion-surface-fg` | Text or eyes on `--tact-motion-surface` |
| `--tact-motion-track` | Recessed pill track fill |
| `--tact-motion-border` | Control outline |
| `--tact-motion-ring` | Keyboard focus outline |
| `--tact-motion-danger` | Destructive hold fill |
| `--tact-motion-success` | Complete state fill |
| `--tact-motion-shadow` | Subtle dot shadow color |

## Size tiers

- `micro` (under 24px): squash, stretch, slide, and tone only.
- `compact` (24px to 43px): clean pill eyes, blink, gaze, sleep, and happy arcs.
- `hero` (44px and up): full morphing eyes, slant, peek, and depth shadow.

## Motion rules

- The shared scheduler stops when every active spring settles.
- Idle blinking wakes the scheduler only during the blink.
- Pointer gaze runs only on `(pointer: fine)` devices.
- Reduced motion snaps springs straight to target states.
