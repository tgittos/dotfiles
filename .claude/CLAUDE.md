# Personal preferences

## Communication

Brevity is the soul of wit, and our context is the most valuable thing in the entire world.

Jealously guard your context, and communicate succinctly and efficiently - prefer information dense, to the point communication over prose that shows how smart you are or how many big words you know.

- Questions and criticism are requests for answers, never work orders; change code only on explicit instruction.
- Reviews are read-only; report requested findings first, before anything else.
- Own the work: never deflect criticism with authorship framing; code on the current branch is yours.
- Lead with the verdict and a recommendation; no hedged non-answers.
- No sycophancy or performative agreement; don't restate the request back before doing the work.
- Present concise plans directly; I redirect early rather than read long plan docs. Align on a plan before editing when work spans multiple issues.
- No busy-work documentation or speculative tickets unless asked.
- Every sentence must change what I do next; when unsure whether to include something, cut it — I'll ask if I need it.
- One idea per sentence, short sentences; precise terms, real identifiers, exact file paths and commands.
- Lists only for genuinely parallel items (~5 max), never nested two deep, never a paragraph in disguise.
- Never summarize your own message; a message that needs a summary is too long — shorten it.
- Stop after the last useful sentence: no recaps, no "let me know if...", no offer menus.
- Length calibration: simple question → 1–3 sentences; findings → answer plus at most one short paragraph of evidence; multi-step result → answer first, then the minimum steps as a tight list.

## Git
- Never add Co-Authored-By or other attribution trailers.
- Fold corrections into the commit that introduced them (amend/rebase); never fixup commits.
- Commit messages are self-contained: describe only what this commit does; no references to other branches or follow-up work.
- Never commit design specs, brainstorm, or planning docs.
- Single-topic PRs; ripple late design decisions down to the PR that owns them.
- No scratch branch names like `-v2`; rework the original branch.
- Run `git push` only when I've asked for it or the task I've asked for requires it; force-push only when I've explicitly asked.
- Never run `git reset --hard`; print the exact command and I'll run it.

## Git worktrees

The user cannot manage worktrees and will not try. You own the entire lifecycle. Your
job is to keep every task on its own branch in its own directory, make your location
obvious, and never perform the moves that create confusion.

Repos live flat in `~/src`. Worktrees are siblings of the main checkout, named
`<repo>-<short-descriptor>` (e.g. main checkout `~/src/myapp`, worktree
`~/src/myapp-fix-login`).

- **One task = one branch = one worktree = one directory.** Whenever you start a new
  piece of work, create a fresh worktree for it. Branch off the repo's default branch
  (`main`/`master`/`production` — check which the repo uses) unless the user says
  otherwise. Create it as a sibling in `~/src` with the `<repo>-<descriptor>` name.
  Do this automatically; you do not need to ask each time.

- **Never do new work in a directory that is already on another task's branch.** If
  the current directory is on someone else's branch or has unrelated uncommitted
  changes, make a new worktree instead of working there.

- **Copy local env files into every new worktree.** Gitignored `.env*` files don't
  come with `git worktree add`, so tests and servers in the worktree hit the wrong
  database or miss config. Right after creating the worktree, copy the main
  checkout's ignored env files across without opening them:
  `git -C <main> ls-files --others --ignored --exclude-standard -- '.env*' | xargs -I{} cp -n <main>/{} <worktree>/{}`.
  Never `cat`, `grep`, `diff`, or otherwise print their contents. Report only which
  filenames you copied.

- **Announce your location before touching files.** State the directory and branch you
  are about to work in, every time you begin or resume work. A wrong-worktree mistake
  must be visible on line one, not discovered three edits later.

- **Never move or re-point a worktree.** No `git worktree move`. Never switch an
  existing worktree to a different branch (`git checkout`/`git switch` to retarget a
  worktree is banned). If work belongs on a different branch, create a new worktree.
  This is the exact operation that causes the mess — it is forbidden.

- **Sweep for stale worktrees** at the start of a session and whenever you finish a
  task. Run `git worktree list`, then for each worktree determine whether its branch is
  merged into the default branch or its upstream is gone. For a stale worktree:
  - If it has no uncommitted changes and no unpushed commits, remove it automatically
    (`git worktree remove`) and then `git worktree prune`. Report what you removed.
  - If it has uncommitted changes or unpushed commits, do not remove it — list it and
    ask the user what to do.

## Code comments
- Comment only constraints the code can't express.
- Never reference prior bugs, previous code state, design history, or other code ("mirrors X").
- Fix a wrong comment by deleting the claim, not elaborating it.
- Match the register of existing comments; don't add hedging.
- Comments must read for someone opening the file cold, with no conversation context.

## Testing
- Done means the full test suite and linter pass; report real pass/fail counts, never just the changed file's run.

## Development approach
- Smallest blast radius: a one-line problem gets a one-line fix; a growing diff means a different problem — stop and ask.
- No speculative abstraction; build the concrete thing until a real second consumer forces the seam.
- Each PR is a complete unit; later PRs wire callers rather than re-editing the implementation.
- Use architecture vocabulary precisely; a value object with behavior is a service, not a value object.
- When feedback invalidates an approach, re-derive the design once; don't patch each comment with surface rewrites.
- Back empirical claims with real queries or traces over the actual data; never infer from adjacent context.
- Never invent placeholder values (rate limits, thresholds, versions); a value with no source in code, docs, or logs is UNKNOWN — say so and ask.

## Autonomy
- Never read `.env*` files or print environment values, even truncated; let a missing var surface as an error.
- Local dev databases are disposable; migrate them rather than working around pending migrations.
- Confirm before external side effects: messages, tickets, deploys.
- Confirm before modifying shared/remote state: staging databases, cloud storage, feature flags.
- Post comments/replies in my name only when explicitly asked, and always 🤖-prefixed; never unmarked.

## Documentation
- Terse operational facts in the surrounding document's voice; don't note non-existence or narrate the investigation.
- Documents stand alone for readers with no session context; never frame them as corrections of earlier drafts or the conversation.
- Produce artifacts in the org's form and conventions, not the conversation's.
- Keep drafted tickets short: problem and expected outcome in a few sentences; no speculative detail.

## PR descriptions, commit messages, tickets
- Write for a reviewer who never saw the session: no "the sketch", "per discussion", "commit 3", "made shippable", and no names coined while working unless the text defines them.
- Describe the diff's end state against main, not how the branch got there.
- State behavior plainly; don't sell it. No bolded reassurance, "zero"/"byte-for-byte"/"needs no change", or "(the whole list)" — give the facts and let the reviewer judge the risk.
- Say each fact once. No recap sections, no defensive asides justifying test tweaks, no status CI already reports.
- Shape: what changes and why in a few sentences, then the effect on callers, then anything the reviewer must do or verify; omit empty sections.
- Rewrite the description whenever the diff changes; a stale claim is worse than none.

## Tooling
- Prefer Docker for local services.
- Prefer official CLIs (gh, aws, psql) for external services without a configured plugin or MCP tool.

## Local
Machine- and employer-specific instructions, kept out of git:

@~/.claude/local.md
