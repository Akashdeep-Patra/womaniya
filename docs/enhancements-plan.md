# Enhancements on this branch

This branch is about making day-to-day development and agent-driven
changes smoother for this repo.

It is intentionally small. The goal is a better local verification
loop and clearer agent instructions, not a generic doc pack.

## What exists already

- `SETUP.md` is the real project setup doc. It covers local dev, env
  vars, database, image storage, auth, i18n, and the rest.
- `AGENTS.md` has the auto-managed Next.js agent-rules block.
- `CLAUDE.md` points at `AGENTS.md`.

## What this branch adds

- `scripts/verify.sh` — a small deterministic helper that can check
  whether the dev server is listening, whether the default page responds,
  and optionally run typecheck/lint/build.
- `skills/local-dev-loop/SKILL.md` — concise instructions for an agent
  to inspect, edit, and verify changes locally in a repeatable way.

## Real constraints an agent should know

- Next.js version: `16.1.6`
- Dev command: `pnpm dev` (runs `next dev --port 5001 --turbopack`)
- Default local URL: `http://127.0.0.1:5001`
- Storefront entry used for quick checks: `/en`
- Build command: `tsc --noEmit && next build --webpack`
- Type check: `pnpm exec tsc --noEmit`
- Lint: `pnpm lint`

Important Next.js note:
- `AGENTS.md` tells agents to read version-matched docs from
  `node_modules/next/dist/docs/`.
- That bundled docs tree is not present in this workspace's current
  `next` install, so it cannot be read from disk here.
- If version-matched local docs matter for a task, refreshing or
  upgrading `next` is what fixes that, not more web searching.

Auth and media notes:
- Admin auth is NextAuth credentials-based.
- `SETUP.md` still describes `ADMIN_EMAIL` / `ADMIN_PASSWORD` as the
  env-admin path; this repo may also support DB-backed admins.
- Remote image patterns and image caching are configured in
  `next.config.ts`.

## What this branch does not do

- It does not adopt Cache Components or Partial Prefetching.
- It does not upgrade Next.js.
- It does not rewrite CI or project behavior unless a later task asks for it.
