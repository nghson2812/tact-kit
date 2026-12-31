# @nghson/tact-motion

Brand-neutral spring-driven expressive dot controls for React.
It has no Tailwind, Radix, or application dependencies.

## Install in a workspace

1. Add `"@nghson/tact-motion": "workspace:*"` to your app `package.json`.
2. Import `@nghson/tact-motion/styles.css` once in your app entry stylesheet.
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
