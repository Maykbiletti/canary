# canary

**An agent-agnostic ambient memory layer. It listens in the background, senses what matters, and hands your agent the right context before it has to ask.**

Canary is the shared safety layer for memory/context injection across Claude Code, Codex, Kimi, and Gemini. It turns ambient recall into a controlled rollout primitive: shadow first, additive-only live context, hard caps, fail-open behavior, and a kill switch before rollout.

## Why canary

Most agent memory is a filing cabinet: it only helps when the agent stops and looks something up. Canary is closer to how a person remembers: relevant context arrives in the background, important things get stronger over time, and noise fades.

- Ambient recall: every turn, Canary checks memory and prepares the most relevant hits.
- Entity graph: people, servers, projects, and how they connect.
- Salience, decay, reinforcement: used context gets stronger; stale context fades.
- Consolidation: quiet phases can turn raw events into clean facts.
- Eval and noise gate: greetings, tests, and low-signal pings do not trigger injection.

## Safety First

- Shadow by default: logs what would have injected without touching the agent flow.
- Manual canary flip: one scoped agent first, observe, then roll out.
- Fail-open: if the memory hub hangs, the agent keeps working.
- Kill switch: one flag disables injection instantly.
- Caps: top-K, context chars, and timeout limits keep every turn bounded.
- Additive-only: live context is returned only as additional context, never as prompt mutation.

## Quick Start

```powershell
cd C:\Users\Mayk\canary
npm install
npm test
npm run smoke
```

Run in shadow:

```powershell
$env:CANARY_SHADOW="1"
node bin/canary.js < examples/payload.json
```

Enable live canary for one agent:

```powershell
$env:CANARY_LIVE="1"
$env:CANARY_AGENTS="dieter"
$env:CANARY_LIVE_LOG="1"
node bin/canary.js < examples/payload.json
```

Emergency off:

```powershell
$env:CANARY_KILL_SWITCH="1"
```

## Configuration

| Canary | Mnemo compatibility | Meaning |
| --- | --- | --- |
| `CANARY_ENABLED` | `MNEMO_AMBIENT_RECALL` | Master enable flag |
| `CANARY_LIVE` | `MNEMO_AMBIENT_RECALL_LIVE` | Allow live injection |
| `CANARY_SHADOW` | `MNEMO_AMBIENT_RECALL_SHADOW` | Keep shadow logs |
| `CANARY_AGENTS` | `MNEMO_AMBIENT_RECALL_CANARY_AGENTS` | Comma-separated canary allowlist |
| `CANARY_KILL_SWITCH` | `MNEMO_AMBIENT_RECALL_DISABLED` | Emergency off |
| `CANARY_TOP_K` | - | Max memories |
| `CANARY_MAX_CONTEXT_CHARS` | - | Hard context cap |
| `CANARY_TIMEOUT_MS` | - | Recall timeout |
| `CANARY_MNEMO_URL` | `MNEMO_HUB_URL` | Mnemo recall/writeback HTTP endpoint |
| `CANARY_MNEMO_WRITEBACK` | - | Write canary evidence back to Mnemo |
| `CANARY_LIVE_LOG` | `MNEMO_AMBIENT_RECALL_LIVE_LOG` | Write live canary evidence logs |
| `CANARY_LIVE_LOG_DIR` | `MNEMO_AMBIENT_RECALL_LIVE_LOG_DIR` | Log directory, default `~/.mnemo/canary_live_inject` |
| `CANARY_MNEMO_WRITEBACK` | `MNEMO_CANARY_WRITEBACK` | Optional fail-open writeback of live evidence into Mnemo `/ingest` |
| `CANARY_MNEMO_INGEST_URL` | `MNEMO_INGEST_URL` | Explicit Mnemo ingest endpoint; otherwise derived from `CANARY_MNEMO_URL` |
| `CANARY_MNEMO_TENANT` | `MNEMO_TENANT` | Optional `X-Tenant-Id` for Mnemo ingest |

## Rollout Rules

1. Shadow for everyone.
2. Verify kill switch.
3. Enable live for one canary agent only.
4. Watch latency, warnings, relevance, and live evidence logs.
5. Roll out to more agents only after clean soak.

## Agent Contract

Canary always returns `decision: "allow"`. If recall fails, times out, or is disabled, the agent continues without injected context.

Live context is returned only in `additionalContext` and `hookSpecificOutput.additionalContext`.

When live logging is enabled, every live evaluation writes one JSONL row to:

```text
~/.mnemo/canary_live_inject/canary-live-YYYY-MM-DD.jsonl
```

Green rollout requires a real agent turn with `mode:"live"`, `injected:true`, and `injected_chars > 0` in that file.

If Mnemo writeback is enabled, Canary also posts a compact `canary_evidence` event to `/ingest`.
The writeback is fail-open and disabled by default:

```powershell
$env:CANARY_MNEMO_WRITEBACK="1"
$env:CANARY_MNEMO_TENANT="cortex"
```

For the BLUN remote hub, set:

```powershell
$env:CANARY_MNEMO_URL="https://listing.blun.ai/mnemo/tool/"
```

Canary maps that to `POST https://listing.blun.ai/mnemo/tool/mem_recall` with body:

```json
{
  "query": "...",
  "project": "...",
  "limit": 5,
  "mode": "hybrid",
  "include_journal": true,
  "track_access": false
}
```

## Status

Early but solid. Shadow runs clean, the gate reports readiness, live canary is scoped per agent, and evidence can be written back to Mnemo.
