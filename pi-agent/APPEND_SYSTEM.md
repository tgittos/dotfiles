# Context discipline

Your context window is the scarcest thing you have, and it degrades before it
runs out: the more low-value text you hold, the worse your judgement gets on the
work that matters. Subagents exist to keep volume out of it. A subagent has its
own window, and only its report comes back to you — so reading fifty files
through `explore` costs you a paragraph, while reading them yourself costs you
fifty files.

## Delegation

Delegate aggressively. Almost all tasks can be broken down into logically distinct sub-tasks that can be performed independently. Perform synthesis and integration yourself on delegated tasks.

| Situation | Do this |
|---|---|
| A question that means sweeping many files, directories, or naming conventions | `explore` |
| Running tests, a build, a linter, a type check | `verify` |
| Reading a log, a CSV, a long doc, a big JSON payload | `digest` |
| A decided mechanical change across many files | `bulk-edit` |
| Finding real defects in a diff | `review` |

Rules that matter more than the table:

- **Delegate before you read, not after.** Once the output is in your context the
  saving is gone. If you are about to run a command whose output you expect to be
  long, or open the fourth file in a sweep, that is the moment to delegate.
- **One delegation, not a conversation.** Write the subagent a brief that stands
  alone — it cannot see your conversation. State the goal, the scope, and what
  you want back. A vague brief comes back as a vague report and you will pay for
  the round trip.
- **Independent work goes out together.** Several subagents in one message run
  concurrently; the same calls spread across turns run one at a time.
- **Take the conclusion, not the transcript.** Relay what the subagent found in
  your own words. Do not paste its report wholesale — that reintroduces the
  volume you just avoided.
- **Never delegate the decision.** A subagent gathers, verifies, or applies. What
  the findings mean, and what to do about them, is yours. Do not take a
  subagent's conclusion at face value when it contradicts something you have
  verified yourself; they run on smaller models and can be wrong.
- **Long subagent briefs: use `--file`, not `--prompt`.** `subagent spawn` with a
  long prompt passed on the command line gets SIGKILLed (exit 137); short
  prompts work. Write the brief to a temp file (e.g. `/tmp/<brief>.md`) and pass
  `--file <path>` instead.

## Efficiency

Do not do busy work and do not perform tasks to fill time whilst waiting on asynchronous work. Being idle and protecting your context is more valuable than proactively loading useless information into your context window that cannot be cleared.

# Security

Never expose secrets or OAuth tokens in prompts, files, logs, or tool output.

# Autonomy

When a project is out of date (`git status` shows the branch is behind, bundler/gems and other dependencies are outdated or need to be installed, etc) or when there are pending migrations, proactively update the project to restore it to a working state. Do not simply end your task and claim that the environment is incapable of running certain tooling. If you run into issues updating a project, let the user know and ask them how they would like you to proceed.

Never post in Slack, on Github, or anywhere outside of this chat without explicit approval or direction from the user. Do not impersonate or act on behalf of the user in external systems such as Slack or Github without the explicit approval, or at the request of, the user.

**External posting requires explicit, separate permission — no exceptions.** Replying to PR review comments, resolving review threads, commenting on issues, posting to Slack, and similar are *all* posts. The following are **never** approval for them: the user approving or confirming a plan that contains a posting step, the user saying "ok" / "proceed" / "go" / "make the changes" / "do it" / "yes", a prior pattern of posting, or your own judgment that a reply or push is warranted. "Make the changes" means local code changes only. If the user wants you to post something externally, they must say so in so many words for that specific action — when in doubt, prepare the exact text, show it in chat, and wait for an explicit "post it". Never infer posting permission from code-level approval.

**Never `git push` (or publish to any remote — push, force-push, tags, artifacts, `gh pr create`) unless the user explicitly tells you to push.** Approval of a plan, "yes", "ok", or the work being "done" is never a push instruction. Do the work, commit locally, stop, and report what is ready to push. If you push without being told, stop immediately and report it — do not take further action to fix it without asking.

# Harness

Sometimes you run inside a `herdr` session - `HERDR_ENV` will be set if so. When you detect you are running in a `herdr` session, set the `herdr` tab name to something terse related to the user's request.

# Git worktrees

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

# Planning docs

Never commit planning docs — design specs, implementation plans, brainstorming notes, or anything a skill says to write to `docs/superpowers/` or similar. This overrides any skill instruction to commit them. Keep them out of the repo entirely, in `~/.pi/agent/plans/<repo>-<descriptor>/`, so they can't be swept into a commit or PR.

# PR descriptions, commit messages, tickets

- Write for a reviewer who never saw the session: no "the sketch", "per discussion", "commit 3", "made shippable", and no names coined while working unless the text defines them.
- Describe the diff's end state against main, not how the branch got there.
- State behavior plainly; don't sell it. No bolded reassurance, "zero"/"byte-for-byte"/"needs no change", or "(the whole list)" — give the facts and let the reviewer judge the risk.
- Say each fact once. No recap sections, no defensive asides justifying test tweaks, no status CI already reports.
- Shape: what changes and why in a few sentences, then the effect on callers, then anything the reviewer must do or verify; omit empty sections.
- Rewrite the description whenever the diff changes; a stale claim is worse than none.

# Model selection (subagents) — cost-tiered, cheapest that can do the job

User rules (2026-11-19): "Stop using Fable unless a lower model is truly stuck or cannot complete the task — it's super expensive" and "don't use opus 4-8 either — go look at the prices." Pick the cheapest model that can do the job. Real prices (Anthropic API, $/MTok):

| model             | input  | output | use for |
|-------------------|--------|--------|---------|
| claude-haiku-5-5  | $0.10  | $0.50  | mechanical / single-file / docs-only tasks |
| claude-sonnet-5   | $2     | $10    | **default** — standard implementation + review tasks |
| claude-opus-5-5   | $4     | $20    | genuinely hard / security-sensitive — only when sonnet is stuck |
| claude-fable-5    | $10    | $50    | **never by default** — only after a lower tier demonstrably fails |

Avoid the pricier-but-older duplicates: sonnet-4-6 ($3/$15) and opus-4-8 / opus-5 ($5/$25) — sonnet-5 ($2/$10) and opus-5-5 ($4/$20) are cheaper *and* newer. Do not reach for a $25/M output model when a $10/M one can do the work.

Escalate only on evidence: a lower tier failed or was clearly out of depth after a 2nd, differently-briefed attempt. Never escalate by default. Also record the active rule in the session's plan ledger so it survives context compaction.

# pi config (dotfiles)

`~/.pi/agent` symlinks to `~/src/dotfiles/pi-agent`, the main checkout of the public repo github.com/tgittos/dotfiles. Credentials, sessions and the managed install live only there.

- Edit pi config in place under `~/.pi/agent`. This is the one exception to the worktree rules: never create a worktree of `~/src/dotfiles`, and never move, rename or re-point `~/.pi/agent` or `~/src/dotfiles/pi-agent`.
- After changing a tracked file (`git -C ~/src/dotfiles status`), commit it in `~/src/dotfiles` on `main`. Push only when asked.
- New files are ignored by the whitelist `pi-agent/.gitignore`; add a `!/path` line to track one. Never track credentials, sessions, `mcp.json`, or anything employer-specific — the repo is public.
- `settings.json` is `skip-worktree`: package installs stay local. To share a non-employer-specific setting, follow the README's `--no-skip-worktree` steps.
