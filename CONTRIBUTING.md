# Contributing to Tact Kit

Thanks for being here. Tact Motion (Ink) and `@tact-kit/ui` get better when people bring real interface problems, careful accessibility reviews, and small, well-tested improvements. Contributions of every size are welcome.

## Before You Start

- Search [existing issues](https://github.com/nghson2812/tact-kit/issues) and pull requests first.
- For a bug, open a [bug report](https://github.com/nghson2812/tact-kit/issues/new?template=bug_report.yml) with a minimal reproduction.
- For a new control, open a [new control proposal](https://github.com/nghson2812/tact-kit/issues/new?template=new_control.yml) before writing code. New Ink controls must earn their place with a real user job, not decoration.
- For a security concern, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
- For a larger API or architecture change, start a discussion or issue so we can agree on the shape before implementation.

## Local Setup

The repository uses Node.js 22 or newer and pnpm 10.34.10.

```sh
corepack enable
pnpm install
```

## Everyday Commands

Run these from the repository root:

| Command | What it verifies |
| --- | --- |
| `pnpm test` | Node tests for spring math plus Vitest/happy-dom behavioral tests for all Ink controls. |
| `pnpm typecheck` | TypeScript checks across every workspace package. |
| `pnpm build` | Builds workspace packages and regenerates the shadcn registry. |
| `pnpm verify:cold-install` | Packs `@tact-kit/motion`, inspects the tarball, and builds fresh Vite + React 18, Vite + React 19, and Next.js 15 App Router apps. Needs network access; run it when packaging, exports, CSS, or entry points change. |

Useful focused commands:

```sh
pnpm --filter @tact-kit/motion test
pnpm --filter @tact-kit/motion build
pnpm --filter @tact-kit/motion size
pnpm run build:registry
```

Run `pnpm --filter @tact-kit/motion size` after building to see raw and gzipped sizes for the engine and every compiled control module.

## Repository Map

| Path | Purpose |
| --- | --- |
| `packages/tact-motion` | **Tact Motion (Ink)**, the public flagship: 29 zero-dependency tactile React controls, engine, and standalone CSS. |
| `packages/tact-ui` | Optional companion: Radix UI + Tailwind CSS v4 primitives and patterns. |
| `apps/showcase` | Local playground for every control. Run it with `pnpm --filter @tact-kit/showcase dev`. |
| `scripts/` | Registry generation, ESM extension normalization, bundle measurement, and cold-install verification. |
| `registry/` | Generated registry output. Do not edit files here by hand; change the source and run `pnpm run build:registry`. |

## Making a Change

1. Create a focused branch from `main`, for example `fix/delete-button-graphemes` or `feat/new-control-name`.
2. Keep each pull request to one behavior change or one tightly related group of changes.
3. Add or update tests for behavior, keyboard handling, accessibility state, reduced motion, and edge cases. Browser behavior belongs in `packages/tact-motion/src/controls.behavior.test.tsx`; static markup checks can live beside it in `controls.test.tsx`.
4. Run `pnpm test`, `pnpm typecheck`, and `pnpm build`. If you changed package exports, `"use client"` boundaries, CSS delivery, or build output, also run `pnpm verify:cold-install`.
5. Update documentation when the public API, catalog, measured sizes, or behavior changes. Add an entry under `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md) for user-visible changes.
6. Open a pull request using the template and describe both what changed and how you verified it.

## Guidelines for New Ink Controls

A new control is a product decision, not just a component file. Please cover these points in the proposal and implementation:

- **Real job.** Name the task the user is doing and why the existing 29 controls do not cover it. If removing the motion would lose no meaning or feedback, it is decoration and does not belong in the library.
- **State first, motion second.** The value, label, and accessibility state must update immediately. Ink's motion explains and celebrates the change; it must never delay the result.
- **Expressive Ink behavior.** Describe Ink's pose, movement, and personality in each state, and how one state blends into the next. Keep resting behavior calm.
- **Keyboard and screen reader behavior.** Use semantic HTML first. Define the role, accessible name, focus behavior, disabled state, keyboard interactions, and live announcements. Verify focus-visible styling.
- **Reduced motion parity.** Support both `prefers-reduced-motion: reduce` and `<html data-motion="reduced">`. Reduced motion must show the final pose and final state immediately.
- **Touch and sizing.** Respect the default 44px touch target, 32px fine-pointer size, and `size="large"` where appropriate.
- **Text safety.** Use `segmentGraphemes` when animating or splitting text so combining diacritics (such as Vietnamese accents) and ZWJ emoji stay intact.
- **Standalone styles.** Use the `--tm-*` tokens with complete light and dark fallbacks. Do not add a Tailwind, Radix, or documented runtime dependency; React remains the only peer dependency.
- **SSR and cleanup.** Mark client modules with `"use client"`, avoid `window`/`document` during render, compose caller handlers, forward refs, and clean up timers, observers, listeners, and scheduler work on unmount, including under React StrictMode.

## Code and Test Expectations

- Match the existing TypeScript style: strict types, named exports, small helpers in `controls/utils.ts` when shared, and no unreviewed `any`.
- Prefer behavioral tests with Testing Library over snapshots of implementation details.
- Test the user path: keyboard operation, disabled states, controlled and uncontrolled values, custom labels, and error states.
- Keep new runtime dependencies out of `@tact-kit/motion`. Development-only tooling belongs at the workspace root.
- Do not edit generated `registry/` files directly. Update the generator or source files, then run `pnpm run build:registry`.
- Accessibility bugs and fixes are first-class changes; include a regression test whenever possible.

## Pull Requests and Reviews

- Keep pull requests small enough to review carefully.
- Fill out the [pull request template](.github/PULL_REQUEST_TEMPLATE.md), including the reduced-motion and Light/Dark checks for UI changes.
- Include screenshots or a short recording for visual changes, and note the browser and input method you used.
- CI must pass: typecheck, tests, and build.
- A reviewer other than the author should approve before merge. Please respond to review comments with code or a clear explanation; maintainers may make small follow-up fixes during merge.

## Reporting Bugs and Proposing Ideas

- Use the [bug report form](https://github.com/nghson2812/tact-kit/issues/new?template=bug_report.yml) and include React version, framework/bundler, browser, reduced-motion state, and a minimal reproduction.
- Use the [new control form](https://github.com/nghson2812/tact-kit/issues/new?template=new_control.yml) to explain the control's real job, Ink's behavior, keyboard and assistive-technology behavior, and why it is not bare decoration.
- Questions and small suggestions are welcome as issues too. Be specific about what you tried.

## Community Standards

Everyone participating in this project is expected to follow our [Code of Conduct](CODE_OF_CONDUCT.md). Be kind, assume good intent, and make room for people with different experiences and accessibility needs.

Please do not include secrets, tokens, or personal data in issues, pull requests, or test fixtures.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE), the same license as this project.
