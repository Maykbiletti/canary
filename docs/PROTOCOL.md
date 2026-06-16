# Canary Protocol

Canary is a provider-neutral hook protocol. Every adapter must preserve these invariants.

## Invariants

- `decision` is always `allow`.
- Failure is `warn + continue`, never block.
- Live context is additive only.
- Shadow mode records `wouldInject`, but returns empty context.
- Live mode injects only for canary allowlisted agents.
- Kill-switch wins over every other flag.
- Top-K, timeout, and context size are hard caps.

## Input Shape

```json
{
  "agent": "dieter",
  "provider": "claude",
  "project": "apps.blun.ai:wizard2",
  "prompt": "user prompt",
  "memories": []
}
```

## Output Shape

```json
{
  "decision": "allow",
  "status": "ok",
  "mode": "live",
  "injected": true,
  "additionalContext": "...",
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": "..."
  }
}
```

## Provider Notes

Claude uses `hookSpecificOutput.additionalContext`.

Codex can read `additional_context` or the generic `additionalContext`, depending on the runtime wrapper.

Kimi and Gemini should consume the same additive block as a pre-prompt/context field, never as an instruction rewrite.

## Rollout

1. Set `CANARY_ENABLED=1`, `CANARY_SHADOW=1`, `CANARY_LIVE=0`.
2. Run soak logs on real traffic.
3. Verify `CANARY_KILL_SWITCH=1` disables everything immediately.
4. Set `CANARY_LIVE=1`, `CANARY_AGENTS=dieter`.
5. Set `CANARY_LIVE_LOG=1` and verify `~/.mnemo/canary_live_inject/canary-live-YYYY-MM-DD.jsonl`.
6. Expand the allowlist only after clean results.

## Live Evidence

The live canary is not green from a smoke test alone. A real agent turn must produce a persistent JSONL row:

```json
{
  "agent": "dieter",
  "runtime": "session-or-thread",
  "mode": "live",
  "injected": true,
  "injected_chars": 1234,
  "top_k": 5
}
```

Default path:

```text
~/.mnemo/canary_live_inject/canary-live-YYYY-MM-DD.jsonl
```
