---
name: local-dev-loop
description: >
  Local edit / inspect / verify loop for this project. Use it to confirm a
  change works at runtime, not just that typecheck or the build passed.
---

# local-dev-loop

A local verification loop for womaniya work.

Use this skill when you want runtime confidence for a change, especially
for UI, routing, or server-logic behavior.

It complements `verification-before-completion`:
- that skill says do not claim success without evidence
- this skill says how to get that evidence here

## Quick defaults

- Dev command: `pnpm dev`
- Dev script: `next dev --port 5001 --turbopack`
- Port: `5001`
- Local URL: `http://127.0.0.1:5001`
- Fast storefront sanity check: `/en`
- Dev log: `/tmp/womaniya-dev.log`

Related commands:
- Type check: `pnpm exec tsc --noEmit`
- Lint: `pnpm lint`
- Build: `pnpm build`

## Verify after an edit

1. Read the relevant code first.
2. Make the smallest change that fits the goal.
3. Run the checks below.
4. Keep what you ran and what happened.

Start with static checks when the change is localized:
- `pnpm exec tsc --noEmit`
- `pnpm lint`
- `pnpm build`

Use runtime checks when behavior matters:
- confirm the dev server is up on port `5001`
- fetch a representative page or route
- check for unexpected fallbacks or console errors if rendering changed
- verify the specific behavior you changed

Useful probes:

```bash
lsof -i :5001 -P -n 2>/dev/null | sed -n '1,200p' || true
curl -sS -o /dev/null -w '%{http_code}' --max-time 12 http://127.0.0.1:5001/en || true
echo ''
```

If visual behavior matters, use the browser/preview tools directly.

For a one-command local check, use:

```bash
bash scripts/verify.sh server
bash scripts/verify.sh page
bash scripts/verify.sh devloop
```

## Dev server lifecycle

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

A healthy local server looks like:
- a `next dev` process exists
- port `5001` is listening
- `/en` returns `200`

Reuse a healthy server. Do not start a second one when port `5001` is
already in use.

If the server disappears after starting:
1. Check whether the background job was cleaned up by the parent shell/agent.
2. Check for `EADDRINUSE` from another process on port `5001`.
3. Check `/tmp/womaniya-dev.log` for a real crash.

## Failure triage

When a route or build fails:

1. Read the error message first.
2. Reproduce it locally if possible.
3. Classify it: compile-time, build-time, dev-server runtime, or browser runtime.
4. Check the smallest relevant change before scanning the whole tree.
5. Record the evidence before proposing a fix.

## What this skill does not do

- It does not make behavior changes for you.
- It does not replace the project's CI.
- It does not assume a change is correct because typecheck or build passed.
