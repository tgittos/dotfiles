---
name: pr-description
description: "Write a GitHub PR description that guides a human reviewer through the change: where to start, what's genuinely hard, what got reworked, and which decisions were debated. Use whenever you're asked to open, create, raise, or draft a PR (including running `gh pr create`), or to write or rewrite a PR description."
---

# PR descriptions reviewers can actually use

Reviewers are drowning in PRs. A description earns its keep by cutting review time: it tells the reviewer where their attention matters and where it doesn't. It is not a changelog of the diff — the diff already exists.

Voice: a colleague walking a teammate through their work. Professional, plain, friendly. Short sentences, real identifiers, no marketing.

## 1. Gather the facts

- `git diff <base>...HEAD --stat` and the full diff; `git log <base>..HEAD` for commit messages.
- The ticket from the branch prefix (e.g. `CO-1234/...`), if it exists.
- The repo's PR template (`.github/pull_request_template.md`). Fill its sections in its order; never replace it with your own layout.

## 2. Find what the reviewer needs to know

Mine the session for three things. Each needs evidence from the work, not a guess.

- **Hard parts** — logic that's subtle, easy to break, or non-obvious: concurrency, transactions, migration ordering, money, auth, retry/idempotency, edge cases you hit while testing.
- **Rework** — code you rewrote more than once, approaches you tried and abandoned, tests that kept failing until a root cause surfaced. Rework marks where the problem is harder than it looks.
- **Debated decisions** — places the user corrected you, rejected an alternative, or chose between options. Capture what was chosen, what was rejected, and the reason.

Also note what's **safe to skim**: generated files (`package_todo.yml`, `swagger/**`, schema dumps), mechanical renames, fixture churn.

If the session doesn't show this — a fresh session, post-`/clear`, or a branch you didn't build — **ask the user before drafting**:

> What should the reviewer focus on? Anything that was tricky, reworked, or argued about while building this?

Never invent difficulty or debate to fill the section. If the change is genuinely straightforward, say so in one line.

## 3. Write it

Within the template's summary section:

1. **What and why** — two to four sentences. The problem, the approach, the effect on callers or users.
2. **Review guide** — the core of the description. A short, ordered reading path:
   - Start here: the file or method that makes the rest make sense.
   - Each tricky spot: link it and say *why* it deserves attention in one or two sentences.
   - Debated decisions: "We chose X over Y because Z." Invite pushback if the reviewer sees it differently.
   - Skim: list the low-risk files so the reviewer doesn't spend time there.
3. **Testing** — in the template's testing section: how to verify it, concretely. Commands, a claim ID, a request. Not "tests pass" — CI reports that.

Link code with GitHub permalinks pinned to the pushed head SHA: `https://github.com/<owner>/<repo>/blob/<sha>/<path>#L<start>-L<end>`. Use `gh repo view --json nameWithOwner -q .nameWithOwner` and `git rev-parse HEAD`.

### Rules

- Describe the end state against the base branch, not the journey. Rework and debate appear only as guidance ("this went through three shapes; the invariant it protects is…"), never as a diary.
- No per-file bullet list restating the diff.
- No session-only vocabulary: no "the sketch", "per discussion", "option B", "commit 3", or names coined while working unless the description defines them.
- No selling: no bolded reassurance, "robust", "comprehensive", "seamless", "zero risk".
- Say each fact once. No summary or recap section.
- Omit empty template sections' placeholder comments; keep the headings the template requires.
- Budget: most PRs fit in under ~250 words. If it runs longer, the PR is probably doing too much — say so to the user.

### Example review guide

> **Review guide**
>
> Start with [`ReserveSyncService#call`](…#L12-L40) — everything else feeds it.
>
> - [`apply_delta`](…#L55-L78) is the risky bit. Snapsheet can return the same activity log twice, so the delta is keyed on `activity_log_id`, not timestamp. This took a few attempts; a timestamp key double-counted reserves under retries.
> - We kept the sync synchronous rather than moving it to a Sidekiq job. Callers need the updated pool in the same response, and the sync is ~50ms. Push back if you think the latency budget doesn't hold.
> - Skim: `package_todo.yml`, `swagger/v1/swagger.json` (generated).

## 4. Confirm, then open

Show the user the title and full description before creating the PR — it's outward-facing. Open as a draft unless they say otherwise. Push only if the user's instructions allow it for this task. When the diff changes later, rewrite the description; a stale claim is worse than none.
