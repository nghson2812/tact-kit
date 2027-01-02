# Security Policy

## Supported Versions

Security fixes are released for the latest published minor line of `@tact-kit/motion` and `@tact-kit/ui`. At the time of writing, that is `0.5.x`; `0.6.x` will be supported as soon as it is released. Older minor versions are not supported.

| Version | Supported |
| --- | --- |
| Latest published 0.x minor (`0.5.x` today) | Yes |
| Older 0.x minors | No |

## Reporting a Vulnerability

Please do **not** open a public issue for a security problem.

Report it privately through GitHub's private vulnerability reporting:

1. Go to the [Security tab](https://github.com/nghson2812/tact-kit/security) of the repository.
2. Choose **Report a vulnerability** (direct link: [open a private advisory](https://github.com/nghson2812/tact-kit/security/advisories/new)).
3. Include the details below. If private reporting is unavailable, contact the maintainer privately through [@nghson2812](https://github.com/nghson2812) on GitHub.

Please include:

- The affected package (`@tact-kit/motion` or `@tact-kit/ui`) and exact version.
- React version, framework or bundler, browser, and operating system.
- A minimal reproduction or proof of concept, plus the steps to reproduce.
- The impact you believe the issue has and any suggested remediation.
- Whether you would like credit in the advisory.

Do not include real secrets, access tokens, or private user data in a report. Use synthetic values in repros.

## What to Expect

- We aim to acknowledge reports within **3 business days**.
- We will investigate, confirm scope, and keep you updated as the issue is triaged.
- We will coordinate a fix, regression test, advisory, and release with you. We aim to resolve confirmed issues within **90 days**, sooner when practical.
- We will credit reporters in the advisory unless you prefer to remain anonymous.

This is a volunteer-maintained project and there is no paid bug bounty program. We still appreciate responsible disclosure and will recognize good-faith reports.

## Scope

In scope includes vulnerabilities in this repository's code, registry output, build scripts, and release workflows, for example:

- Cross-site scripting or unsafe HTML injection through component labels, messages, or user-provided content.
- Improper focus handling, keyboard traps, or ways hidden content remains exposed to assistive technology.
- Cross-request state leakage or unsafe server rendering in Next.js App Router / React Server Components.
- Supply-chain or release-integrity issues in package publishing or GitHub Actions.
- Accessibility or security regressions in `@tact-kit/motion` CSS or JavaScript.

Out of scope includes:

- Vulnerabilities in applications that use the components incorrectly (for example, passing untrusted raw HTML as a React node).
- Vulnerabilities in third-party dependencies of `@tact-kit/ui` or a consumer app; please report those upstream.
- Denial-of-service reports that require unrealistic input sizes or local device access without a broader security impact.
- Social engineering, spam, or automated scanner output without a reproducible issue.

## Release Integrity

npm packages are published from GitHub Actions using npm Trusted Publishing (OIDC) with provenance enabled; no long-lived `NPM_TOKEN` is stored in repository secrets. The shadcn registry is built and deployed from `main` through GitHub Actions.

## Safe Harbor

We will not pursue legal action against researchers who make a good-faith effort to follow this policy, avoid privacy violations, avoid disrupting other users' data or services, and give us reasonable time to fix the issue before public disclosure. Thank you for helping keep Tact Kit users safe.
