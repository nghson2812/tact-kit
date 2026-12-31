# @nghson/tact-ui

Brand-neutral calm, tactile React UI primitives built on Radix UI and Tailwind CSS v4.
Pairs optionally with `@nghson/tact-motion` for spring-driven expressive controls.

## Install in a workspace

1. Add `"@nghson/tact-ui": "workspace:*"` to your app `package.json`.
2. Add `@source "<path-to>/packages/tact-ui/src/**/*.{ts,tsx}";` to your Tailwind v4 entry CSS.
3. Import `@nghson/tact-ui/controls.css` inside the component layer after `@import "tailwindcss";`.
4. Supply the standard design tokens (`--background`, `--foreground`, `--primary`, `--card`, `--popover`, `--secondary`, `--muted`, `--accent`, `--border`, `--input`, `--ring`, `--destructive`, `--success`, `--warning`, `--info`) on `:root`.

## App-neutral boundaries

- `AnimatedThemeToggler` accepts `storageKey` (default `"theme"`).
- `AvatarFrame` and `AvatarOnlyFrame` take plain `image`, `name`, `kind`, and optional `marker` props so each app supplies its own avatars and identities.
- `sidebar.tsx` includes its own pure DOM shortcut guards (`isEditing`, `hasOpenDialog`).
