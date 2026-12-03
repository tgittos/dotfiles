# /btw

Ask a side question about the current pi session without interrupting it:

    /btw what are you doing?

Works while the agent is running. The answer comes from recent history plus whatever is
in flight right now (the reply being written, tools currently running). It appears in an
overlay (Esc/Enter closes and cancels). Nothing is added to the session; the main agent
never sees the question. The side model has no tools.

## Herdr tab title

Inside herdr, you can ask `/btw set the tab title to what you're working on`. The model
ends its answer with a `TAB_TITLE:` line; the extension strips it and runs
`herdr tab rename` (title capped at 40 chars). It never renames unless asked.

## Config

Optional `~/.pi/agent/btw.json`:

```json
{ "model": "provider/model-id", "tokenBudget": 16000 }
```

- `model` — defaults to the session's current model. If unavailable, warns and falls back.
- `tokenBudget` — approximate size of the context sent (chars/4). Oldest messages are dropped first; each tool result is capped at 2000 chars.

## Local models (llama.cpp)

llama-server with `--parallel 1` (the default) handles one request at a time, so a `/btw`
sent mid-run waits for the agent's current request to finish. `--parallel 2` lets it answer
immediately, at the cost of halving each slot's context size.

## Tests

    node --test context.test.ts
