# Claude Code Hook

Canary is meant to run as a `UserPromptSubmit` hook. The hook must be installed in the agent runtime that is doing the real work, not only in a smoke shell.

Minimum environment for Dieter canary:

```powershell
$env:CANARY_ENABLED="1"
$env:CANARY_LIVE="1"
$env:CANARY_AGENTS="dieter"
$env:CANARY_AGENT="dieter"
$env:CANARY_PROVIDER="claude"
$env:CANARY_LIVE_LOG="1"
$env:CANARY_MNEMO_URL="https://listing.blun.ai/mnemo/tool/"
```

Hook command:

```powershell
node C:\Users\Mayk\canary\bin\canary.js
```

On a Linux host, use the matching absolute path, for example:

```bash
node /home/admin/canary/bin/canary.js
```

Recall endpoint mapping:

- `CANARY_MNEMO_URL=http://127.0.0.1:7117` calls `POST http://127.0.0.1:7117/tool/mem_recall`.
- `CANARY_MNEMO_URL=https://listing.blun.ai/mnemo/tool/` calls `POST https://listing.blun.ai/mnemo/tool/mem_recall`.

Request body:

```json
{
  "query": "prompt + project context",
  "project": "apps.blun.ai:wizard2",
  "limit": 5,
  "mode": "hybrid",
  "include_journal": true,
  "track_access": false
}
```

Verification gate:

1. Restart the active agent session after adding the hook/env.
2. Send one real work prompt.
3. Confirm the prompt visibly received the Top-5 additive memory block.
4. Confirm the live evidence log contains `mode:"live"`, `injected:true`, and `injected_chars > 0`.

Default evidence path:

```text
~/.mnemo/canary_live_inject/canary-live-YYYY-MM-DD.jsonl
```

If this file is missing, the active runtime is not verified, even if a standalone smoke says `injected=true`.
