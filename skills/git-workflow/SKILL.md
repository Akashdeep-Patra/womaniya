---
name: git-workflow
description: >
  A clean deterministic git workflow for this project: branch, verify,
  push, review, squash-merge, keep the remote branch if desired, then
  clean up local branches and pull latest main.
---

# git-workflow

A reusable Git workflow for this repo. Use it when you want a predictable
sequnce for feature work that ends with a clean local state and an optional
remote branch.

This skill is intentionally about the workflow, not about what code to
write.

## When to use it

Use this skill for any feature task that should end with:
- local verification before raising the PR
- a PR that can be approved and squash-merged
- the remote feature branch kept by choice
- local cleanup after the merge
- a final pull of latest main

## Prerequisites

- The repo uses `pnpm`.
- Default dev server: `pnpm dev`, port `5001`, `http://127.0.0.1:5001`.
- Verification helper: `bash scripts/verify.sh`.
- Local dev-loop skill: `skills/local-dev-loop`.

## Workflow

### 1. Start from latest main

```bash
git fetch origin
git checkout main
git pull origin main
```

### 2. Create a feature branch

```bash
git checkout -b feat/<short-description>
```

Use a branch name that says what the change is, not how big it is.

### 3. Make the change

- Keep the change small and reviewable.
- Edit the smallest scope that fits the goal.
- Prefer one logical commit per concern if the work has more than one.

### 4. Verify locally

Run the local verification loop before raising the PR:

```bash
pnpm exec tsc --noEmit
pnpm lint
bash scripts/verify.sh devloop
```

If the change is visual or behavior-sensitive, also use the browser/preview
tools directly.

Do not raise a PR just because typecheck or build passed.

### 5. Commit and push

```bash
git add <files>
git commit -m "<concise message>"
git push -u origin feat/<short-description>
```

Push before creating the PR. GitHub CLI needs the remote branch to exist.

### 6. Raise the PR

```bash
gh pr create \
  --title "<type>(scope): <summary>" \
  --body-file /tmp/gh_pr_body.txt \
  --base main \
  --head feat/<short-description> \
  --repo Akashdeep-Patra/womaniya
```

Include in the PR body:
- what changed
- why it changed
- what local verification ran
- any CI notes

### 7. Wait for CI

Watch the PR checks:
- Type Check
- Lint
- Build
- Bundle Size
- GitGuardian Security Checks
- Vercel Preview Comments
- Vercel deployment status

Do not merge while relevant checks are still failing or missing.

If a check is unclear, inspect it before merging. Do not assume success
from a missing or indeterminate status.

### 8. Review and merge

Approve the PR if you are able to. If the PR is your own and GitHub
rejects `--approve`, that is expected; the merge step is what matters.

Squash-merge with:

```bash
gh pr merge <number> \
  --squash \
  --delete-branch=false \
  --repo Akashdeep-Patra/womaniya \
  --body-file /tmp/gh_pr_body.txt
```

Keep `--delete-branch=false` when you want the remote feature branch to
remain.

### 9. Clean up locally

After the merge:

```bash
git fetch origin
git checkout main
git pull origin main
git branch -d feat/<short-description>
```

If `git branch -d` warns that the branch is merged to the remote but not
to HEAD, that is fine when the remote branch is intentionally kept. The
important part is that local main is current.

### 10. Final state

End with:
- local `main` up to date with `origin/main`
- no leftover feature branch locally
- remote feature branch present only if you chose to keep it

Verify with:

```bash
git status --short
git branch --list
git rev-list --left-right --count origin/main...main
git branch -r --list feat/<short-description>
```

## What this skill does not do

- It does not decide what code to change.
- It does not force a remote branch deletion.
- It does not replace project CI.
- It does not assume a PR is ready just because it exists.
