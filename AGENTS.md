<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project setup and workflow

This project already has a full setup guide in `SETUP.md`. Treat that as
the source of truth for local dev, environment variables, database,
images, auth, i18n, and the rest.

## Local development basics

- Package manager: `pnpm`
- Dev server: `pnpm dev` (runs `next dev --port 5001 --turbopack`)
- Port: `5001`
- Local URL: `http://127.0.0.1:5001`
- Fast storefront sanity check: `/en`
- Type check: `pnpm exec tsc --noEmit`
- Lint: `pnpm lint`
- Build: `pnpm build`

Note: `SETUP.md` still mentions `ADMIN_EMAIL` / `ADMIN_PASSWORD` as the
env-admin path. This repo may also support DB-backed admin accounts.

## Next.js version and docs

- Next.js version: `16.1.6`
- `AGENTS.md` tells agents to read version-matched docs from
  `node_modules/next/dist/docs/`.
- That bundled docs tree is not present in this workspace's current
  `next` install, so it cannot be read from disk here.
- If version-matched local docs matter for a task, refreshing or
  upgrading `next` is what fixes that, not more web searching.

## Local verification loop

A small local verification helper exists:
- `scripts/verify.sh` — checks the dev server and default page, and can
  run typecheck/lint/build.

A local dev-loop skill exists:
- `skills/local-dev-loop` — concise instructions for inspecting, editing,
  and verifying changes locally in a repeatable way.

When changing this project, verify locally before claiming the change
works. A passing type check or build is not enough for behavior changes.
