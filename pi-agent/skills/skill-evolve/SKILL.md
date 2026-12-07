---
name: skill-evolve
description: Use when the user wants to mine past Claude Code sessions for skill improvements — "run skill evolution", "harvest my sessions", "evolve the skills", "what should our skills learn from recent sessions", or reviewing/reconciling pending skill proposals. One invocation runs one iteration.
---

# Skill evolve

WikiSkill-style loop (arXiv:2608.27454) over this machine's real session
transcripts: harvest → wiki maintenance → one atomic skill proposal. The loop
never edits skills; it emits proposal diffs the user applies. The wiki is
never rolled back.

## Workspace

`~/.claude/projects/<slug>/wikiskill/` where `<slug>` = `pwd | tr '/._' '---'`
(verify the dir exists — it also holds the session transcripts). Bootstrap on
first run:

```
raw/          wiki/patterns/     proposals/
wiki/index.md wiki/logs.md wiki/skill-impact.md   state.json  # {"watermark": iso8601}
```

Seed the three wiki files with a one-line heading each if missing.

## 1. Reconcile pending proposals

For each `proposals/*.md` with `Status: pending`: read its target file. Change
present → set `Status: accepted`. Absent → ask the user (pending / rejected),
one line per proposal. Every resolution appends to `wiki/skill-impact.md`: the
proposal file name, target skill, outcome, and — for rejections — the full
diff, so the Proposer never re-proposes it.

## 2. Harvest

Transcripts live beside the workspace as `<session-id>.jsonl`. For each one
with mtime > watermark, excluding the current session (its id is in your
scratchpad path) and files < 5KB:

```
ruby ~/.claude/skills/skill-evolve/scripts/flatten.rb <t>.jsonl > raw/<session-id>.md
```

Delete digests whose header says `User messages: 0`. Update the watermark.
Zero new digests → report that and stop. (`scripts/check.sh` verifies the
flattener after any edit to it.)

## 3. Wiki Maintainer (subagent)

Select up to 8 digests: every one containing `ERROR ` or an interruption
marker first, newest-first for the rest. Spawn one general-purpose agent with
`references/maintainer.md` as its instructions, passing the workspace path and
the digest list. It edits `wiki/` only.

## 4. Skill Proposer (subagent)

Spawn one general-purpose agent with `references/proposer.md` as its
instructions, passing the workspace path, the digest list, and the skill
roots (`<repo>/.claude/skills/`, `~/.claude/skills/`). It writes exactly one
`proposals/NNN-<skill-name>.md` (next sequential NNN) — or declines with a
reason. It touches nothing else.

## 5. Report

Show the user the proposal verbatim (or the decline reason), plus one line of
wiki delta (patterns created/updated). Do not apply anything.

## Guardrails

- Skills are edited only by the user applying a proposal — never by this loop.
- `wiki/` and `raw/` are never pruned or rolled back by this loop.
- One proposal per iteration; run again for another.
