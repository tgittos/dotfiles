---
name: pi-setup
description: 'Use when the user wants pi (the pi.dev coding agent) to use a model from a local or custom provider — oMLX, Ollama, or any OpenAI-compatible or remote endpoint — or when pi misbehaves with such a model: entry missing or greyed out in /model, context overflows on a local server, sampling seems wrong, or generation runs uncapped.'
---

# pi custom model providers

Register providers and models in `~/.pi/agent/models.json`. The file hot-reloads
every time `/model` opens — no restart. Authoritative reference ships inside the
installed package (`$(npm root -g)/@earendil-works/pi-coding-agent`):
`docs/models.md` and the validation schema `dist/core/model-config.js`. Web:
https://pi.dev/docs/latest/models.

## Schema essentials

- Provider: `baseUrl` (include `/v1` for OpenAI-compatible), `api`
  (`openai-completions` | `openai-responses` | `anthropic-messages` |
  `google-generative-ai`), `apiKey`, `compat`, `models[]`.
- `apiKey` is optional in the schema, but without any auth the model shows
  greyed out in `/model`. Keyless local server: any dummy string. Real keys:
  `/login` or env resolution.
- Model: `id` (required), `name`, `input`, `contextWindow`, `maxTokens`,
  `samplingParams`, `reasoning`, `cost`.

## Local oMLX

oMLX (`omlx`, Homebrew) is a multi-model OpenAI-compatible server for Apple
Silicon. `omlx start` / `stop` / `restart` manage the background server;
`omlx diagnose` for trouble. State lives in `~/.omlx`:

- `server.args` — launch flags, including `--port` (17801 here).
- `settings.json` — global defaults (`sampling.max_context_window`,
  `sampling.max_tokens`) and `auth`. `allow_unauthenticated_inference: false`
  means chat requests need a real oMLX API key, even though `/v1/models`
  answers without one.
- `model_settings.json` — per-model overrides (`max_context_window`,
  `max_tokens`, sampling, `force_sampling`) keyed by model id.

```json
{
  "providers": {
    "omlx-qwen4": {
      "name": "oMLX (Qwen 4, local)",
      "baseUrl": "http://127.0.0.1:17801/v1",
      "api": "openai-completions",
      "apiKey": "<oMLX API key>",
      "models": [
        {
          "id": "mlx-community--Qwen4-35B-A3B-4bit",
          "name": "Qwen 4 35B-A3B (oMLX 4-bit, local)",
          "reasoning": true,
          "input": ["text", "image"],
          "contextWindow": 1048576,
          "maxTokens": 32768,
          "compat": {
            "maxTokensField": "max_tokens",
            "supportsReasoningEffort": false,
            "supportsUsageInStreaming": true,
            "thinkingFormat": "qwen-chat-template"
          },
          "samplingParams": { "temperature": 1.0, "top_p": 0.95, "top_k": 20 }
        }
      ]
    }
  }
}
```

- `id` must match `curl -s http://127.0.0.1:17801/v1/models` verbatim
  (oMLX uses `org--repo` ids); oMLX routes by model id.
- `contextWindow` = that model's `max_model_len` from `/v1/models` (its
  `model_settings.json` `max_context_window`, else the global
  `sampling.max_context_window`), never the model card's native max —
  otherwise pi overflows the server before compacting.
- `maxTokens` ≤ the model's `max_tokens` in oMLX.
- Sampling: with `force_sampling: false` oMLX lets request params override
  its per-model defaults. Either omit `samplingParams` so oMLX stays the
  single source of truth, or mirror the oMLX values exactly; don't let the
  two drift.
- `maxTokensField: "max_tokens"` — pi otherwise sends `max_completion_tokens`.
- Qwen thinking models: `reasoning: true` plus
  `thinkingFormat: "qwen-chat-template"`.
- `omlx launch <tool> --model <m>` wires other agents (e.g. codex) to oMLX;
  pi uses `models.json` instead.

## Ollama

`baseUrl: "http://localhost:11434/v1"`, ids from `ollama list` (verbatim,
e.g. `llama3.1:8b`). Set `compat: { "supportsDeveloperRole": false,
"supportsReasoningEffort": false }` — pi's shipped docs recommend this for
Ollama. Effective context is Ollama's `num_ctx` / `OLLAMA_CONTEXT_LENGTH`
(default ~4096) regardless of `contextWindow` — raise it on the Ollama side
for long sessions and set `contextWindow` to match.

## Select and verify

1. Server up: `curl -s <baseUrl>/models` (oMLX: also confirms ids and
   `max_model_len`). If down: `omlx start`.
2. `pi --list-models <provider>` — greyed out means apiKey/auth missing.
3. One-shot: `pi --model "<provider>/<id>"` then a trivial prompt; a
   models.json schema error surfaces at startup.
4. In the TUI: `/model` picker or `/model <provider>/<id>`.

## Common mistakes

| Mistake | Symptom |
|---|---|
| Native context instead of server `max_model_len` | context errors from the server |
| `samplingParams` drifting from oMLX per-model sampling | silent behaviour change |
| No `apiKey` | registration throws; model greyed out |
| Dummy `apiKey` against oMLX with auth on | 401 on chat, though `/models` works |
| `baseUrl` missing `/v1` | 404 on chat completions |
| `id` not matching `/v1/models` | model-not-found from oMLX |
