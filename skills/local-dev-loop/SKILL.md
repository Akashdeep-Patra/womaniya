---
name: local-dev-loop
description: >
  Local development and verification loop for this project. Use it to make
  edits, then verify them deterministically instead of only trusting
  typecheck/build outputs.
---

# local-dev-loop

A local edit / inspect / verify loop for womaniya work.

## When to use it

Use this skill whenever you want to confirm that a change works at runtime,
not just that the types or the build are happy.

It complements the verification-before-completion skill:
- verification-before-completion is the general "do not claim success without evidence" rule
- local-dev-loop is the concrete runtime loop for this repo

## Prerequisites

- The project must be able to run `next dev`.
- For runtime checks against the app, the dev server must be up.
- Default dev server:
  - command: `pnpm dev`
  - port: 5001
  - local URL: http://127.0.0.1:5001

## Workflow

1. Inspect the relevant code first.
2. Make the smallest change that addresses the goal.
3. Run the local verification steps below.
4. Keep evidence of what you ran and what happened.

## Local verification steps

### Static checks

- typecheck: `pnpm exec tsc --noEmit`
- lint: `pnpm lint`
- build: `pnpm build`

Use these for fast feedback and for CI-like confidence. They do not replace runtime checks for UI behavior.

### Runtime checks

When the dev server is up:

- confirm the server is listening on port 5001
- fetch a representative page or API route
- check for console errors or unexpected fallbacks if the change affects rendering
- verify the behavior you changed, not just that a page returns 200

Useful probes:

```bash
lsof -i :5001 -P -n 2>/dev/null | sed -n '1,200p' || true
curl -sS -o /dev/null -w '%{http_code}' --max-time 12 http://127.0.0.1:5001/en || true
echo ''
```

If visual behavior matters, use the browser/preview tooling directly.

## Dev-server lifecycle

Start:

```bash
rm -f /tmp/womaniya-dev.log
pnpm dev > /tmp/womaniya-dev.log 2>&1 &
echo "started pid $!"
```

Then verify:

```bash
sleep 20
pgrep -af "next dev" | sed -n '1,20p'
lsof -i :5001 -P -n 2>/dev/null | sed -n '1,200p' || true
curl -sS -o /dev/null -w '%{http_code}' --max-time 12 http://127.0.0.1:5001/en || true
echo ''
tail -n 25 /tmp/womaniya-dev.log
```

Healthy local state:
- a `next dev` process exists
- port 5001 is listening
- `/en` returns 200

Reuse a healthy server; do not start a second one when port 5001 is already in use.

If the server disappears after starting:
1. Check whether the background job was cleaned up by the parent shell/agent.
2. Check for `EADDRINUSE` from another process on port 5001.
3. Check `/tmp/womaniya-dev.log` for a real crash.

## Failure triage

When a route or build fails:

1. Read the error message first.
2. Reproduce it locally if possible.
3. Identify whether it is compile-time, build-time, dev-server runtime, or browser runtime.
4. Check the smallest relevant change before scanning the whole tree.
5. Record the evidence before proposing a fix.

## What this skill does not do

- It does not make behavior changes for you.
- It does not replace the project's CI.
- It does not assume a change is correct because a type check or build passed.
