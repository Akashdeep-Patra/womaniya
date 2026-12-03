# Enhancements plan

## Goals

1. Make local development more deterministic and easier to verify.
2. Make agent-driven changes easier to run safely and review.
3. Improve Next.js-relevant workflow surfaces where they actually help:
   - runtime verification during dev
   - cache and bundle awareness
   - clearer failure triage
4. Leave behavior-heavy upgrades as deliberate decisions, not automatic ones.

## Principles

- Start from verification, not from speculation.
- Prefer small, reviewable changes.
- Separate infrastructure and instructions from behavior changes.
- Keep the real project out of big behavior changes until a change is worth making.

## Workstreams

### 1. Dev-loop and verification foundation

Create a reusable local verification flow for this repo:

- a verifier helper that can run against the live dev server when it is up
- commands for typecheck, lint, build, and runtime sanity checks
- a small failure-triage checklist for when the dev server disappears or a route fails

Why this matters:
- The real project already has Turbopack dev, CI typecheck/lint/build, and a dev server we can run locally.
- What is weaker is a consistent local way to verify UI/runtime changes without ad-hoc shell plumbing.

Deliverable:
- `scripts/verify.sh`
- `skills/local-dev-loop/SKILL.md`
- short `docs/dev-loop.md` notes

### 2. Agentic workflow instructions

Improve how an agent should work in this repo:

- point agents at the real constraints and patterns here
- clarify the preferred edit/verify cycle
- document the local dev server lifecycle so retry loops are deterministic
- note the Next.js version and what that means for docs lookups

Why this matters:
- The auto-generated `AGENTS.md` block is the recommended managed-instructions path.
- Beyond that, the repo still benefits from clearer local workflow instructions for repeated work.

Deliverable:
- `docs/agent-workflow.md`
- optional additions to a repo-level instruction file later, if we decide to keep one

### 3. Next.js caching and bundle awareness

Study and optionally prepare for adoption of:

- Cache Components + Partial Prefetching
- `use cache` / `cacheLife` patterns that fit this storefront
- bundle analysis workflow with `next build --analyze` or `npx next analyze --output`

Why this matters:
- This is the biggest Next.js-relevant workflow lever from the current docs.
- It is also behavior-changing, so it should be adopted deliberately, not accidentally.

Deliverable:
- `docs/cache-adoption-notes.md`
- a sampling plan, not a wholesale change

### 4. Next.js version and upgrade path

Record the current state and the safe upgrade options:

- current `next` version
- differences between manual upgrade and agent-guided upgrade
- CI upgrade workflow option in 16.5
- the missing local bundled-docs situation and what fixes it

Why this matters:
- The `AGENTS.md` block points agents at `node_modules/next/dist/docs/`.
- That path is not present in this workspace's current install, which weakens version-matched doc lookups here.

Deliverable:
- `docs/nextjs-version-and-upgrade-notes.md`

### 5. Design and frontend workflow

Use existing frontend skills where they apply:

- visual polish and component decisions
- shadcn/ui patterns
- view transitions if relevant
- web-design-guidelines checks

Why this matters:
- Design and UI workflow improvements are more useful when tied to a real task.
- Installing more design skills without a task is lower value than using the existing ones well.

Deliverable:
- task-scoped design notes, not a generic redesign

## Implementation order

1. Dev-loop and verification foundation
2. Agentic workflow instructions
3. Next.js version / caching / bundle notes
4. Targeted design/UI improvements attached to a real task

## Out of scope for this pass

- wholesale production behavior changes without a clear goal
- changes that should first be validated on the live app
- anything the user did not ask for in this branch

## How success is measured here

- A dev can run a small set of deterministic checks after an edit.
- An agent can follow a clear inspect/edit/verify cycle.
- Notes exist for the biggest optional Next.js upgrades so they can be chosen deliberately later.
