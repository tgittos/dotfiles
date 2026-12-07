---
name: rebase-stack
description: Rebase a branch or a stack of stacked PR branches onto origin/main — dropping squash-merged commits, re-stacking child branches, folding review fixes into the commit that introduced them, verifying, and printing (never running) the force-push commands. Triggers include "rebase this stack", "rebase onto main", "restack", "update the stack", "fold this review fix in", or a rebase after a parent PR in the stack merged.
---

# Rebase a stacked-PR series onto origin/main

## 1. Map the stack before touching anything

- `git fetch origin`
- Find the stack: `gh pr list --search "<ticket>" --state all --json number,headRefName,baseRefName,state` — merged PRs tell you which commits should drop; open PRs with a branch base (not main) are children.
- Record the current tip SHA of every local branch in the stack. Old tips are the `--onto` anchors; without them, re-stacking children means recovering SHAs from reflog.
- Working tree must be clean.

## 2. Rebase bottom-up

- Bottom branch: `git rebase origin/main`. Squash-merged commits drop
  automatically ("skipped previously applied commit"); if an expected drop
  doesn't happen, stop and diff against main rather than keeping a duplicate.
- Each child, in stack order: `git rebase --onto <new-parent-tip> <old-parent-tip> <child>`.
- Conflicts: resolve hunk by hunk, never a scripted union merge.

## 3. Folding a review fix

- Amend into the commit that introduced the code (`--amend` or interactive-equivalent), never a fixup commit — then re-stack every child on the new tip (step 2, with the pre-amend SHA as the old anchor).
- Exception: if the user says to keep review history on a pushed PR, a separate commit is fine — ask only when it's ambiguous.

## 4. Verify

Run the repo's own done-checklist (project CLAUDE.md) on the top of the stack; at minimum the full test suite and linter. Report real pass/fail counts.

## 5. Hand off the push

Never push. Print the exact commands, in stack order:

```
git push --force-with-lease origin <branch>   # one per branch
```

If a lease is rejected with "stale info", the remote changed: fetch that
branch and inspect what's there before advising any overwrite — a parent PR
merging often triggers GitHub to auto-rebase the child branch remotely
(check whether the remote version contains work yours doesn't). After a
parent merges, confirm the squash commit is an ancestor of origin/main
(`git merge-base --is-ancestor`), rebase the child onto origin/main, and
expect GitHub to retarget the child PR's base automatically.

## Restructuring (splitting/smearing PRs)

When the job is reshaping the stack rather than rebasing it: propose the plan
first as a table — branch name, parent, one-line topic scope, files touched —
and wait for approval before creating or rewriting anything.
