# tact-kit

Calm, tactile, brand-neutral React UI packages designed for reuse across projects.

| Package | Version | Purpose | Distribution |
| --- | --- | --- | --- |
| **`@tact-kit/ui`** | `0.5.1` | Radix UI + Tailwind CSS v4 primitives and patterns | npm package **and** shadcn-compatible registry |
| **`@tact-kit/motion`** | `0.5.1` | Spring-driven dot controls and sixteen complete Ink controls (React peer only) | npm package |

## Install full packages (npm)

```sh
pnpm add @tact-kit/ui @tact-kit/motion
```

Import styles once in your app entry CSS:

```css
@import "@tact-kit/ui/controls.css";
@import "@tact-kit/motion/styles.css";
```

## Install individual components (shadcn registry)

Light projects can copy only the components they need without installing unused peer dependencies:

```sh
npx shadcn add https://nghson2812.github.io/tact-kit/r/button.json
```

See the full component index at `https://nghson2812.github.io/tact-kit/r/registry.json`.

## Development

```sh
pnpm install
pnpm run typecheck
pnpm run test
pnpm run build
```

## Release

1. Bump package versions in `packages/*/package.json`.
2. Commit and push a `v*` tag (for example `v0.1.0`).
3. GitHub Actions runs checks, publishes to npm via Trusted Publishing (OIDC, no `NPM_TOKEN` needed), and deploys the `shadcn` registry to GitHub Pages.

## Attributions

- `packages/tact-ui/src/sidebar.tsx` is adapted from [shadcn/ui](https://ui.shadcn.com/docs/components/radix/sidebar) (MIT License).
- `packages/tact-motion` eye-contour and spring-control concept is inspired by [moody](https://moody-ball.pages.dev/) by `nicorvn` (MIT License).

## License

MIT License. Copyright (c) 2026 nghson2812.
