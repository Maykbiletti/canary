# canary

**An agent-agnostic ambient memory layer. It listens in the background, senses what matters, and hands your agent the right context before it has to ask.**

Like the bird that warns the mine, canary sits quietly alongside any coding agent and surfaces the few memories that matter for the moment at hand. No manual lookups. No overwriting. Just the right context, injected additively, exactly when it is useful.

Built to run with **Claude Code, Codex, Kimi, and Gemini** through thin per-runtime adapters over one shared, model-neutral core.

---

## Why canary

Most agent memory is a filing cabinet: it only helps when the agent stops and walks over to look something up. canary is closer to how a person remembers — relevant context simply *arrives* in the background, the important things get stronger over time, and the noise fades.

- **Ambient recall** — every turn, canary checks memory and prepares the most relevant hits. Nothing is overwritten; a small additive context block is offered to the agent.
- **Entity graph** — people, servers, projects and how they connect, so related context comes along for the ride.
- **Salience, decay, reinforcement** — what gets used grows stronger, what goes untouched fades. The store stays sharp instead of bloated.
- **Consolidation ("sleep")** — in quiet phases canary turns raw events into clean facts and links them in the graph.
- **Eval / noise gate** — greetings, tests and status pings never trigger an injection. A gate decides when shadow is clean enough to go live.

## Safety first

canary is designed to never get in the agent's way.

- **Shadow by default** — canary logs *what it would have injected* without touching the agent's output. You watch before you trust.
- **Manual canary flip** — go live for a single agent first (scoped by name), observe, then roll out. No silent auto-flip.
- **Fail-open** — if the memory hub hangs, the agent keeps working. A turn is never blocked on memory.
- **Kill switch** — one env flag disables injection instantly.
- **Caps** — top-K results, context-size and timeout limits keep every turn fast and bounded.

## How it works

```
        agent turn
            |
            v
   +--------------------+        +-------------------+
   |  runtime adapter   | -----> |  canary core      |
   | (claude/codex/...) |        |  recall + rank    |
   +--------------------+        |  entity graph     |
            ^                    |  salience/decay   |
            |  top-K additive    |  consolidation    |
            |  context block     |  eval / gate      |
            +--------------------+-------------------+
                                         |
                                   memory store
```

The **core** is model-neutral: recall, ranking, graph, decay, consolidation, gating. Each **adapter** is a thin layer that plugs the core into one runtime's turn lifecycle. Adding a new agent means writing an adapter, not touching the core.

## Quickstart

```bash
git clone https://github.com/<org>/canary.git
cd canary
npm install
npm test            # full suite
npm run gate        # prints readiness: shadow vs ready_for_manual_live_flip
```

Run in shadow (safe, logs only):

```bash
CANARY_SHADOW=1 <your agent>
```

Flip a single agent live (canary):

```bash
CANARY_LIVE=1 CANARY_AGENTS=dieter <your agent>
```

Kill switch (instant off):

```bash
CANARY_RECALL=0
```

## Adapters

| Runtime      | Status   |
|--------------|----------|
| Claude Code  | hook adapter |
| Codex        | adapter |
| Kimi         | adapter |
| Gemini       | adapter |

Each adapter implements the same small contract: give the core the current turn, receive an additive context block (or nothing). Write one for any runtime that can run a pre-turn hook.

## Configuration

| Variable           | Purpose                                              |
|--------------------|------------------------------------------------------|
| `CANARY_SHADOW`    | Log-only mode, no injection (default).               |
| `CANARY_LIVE`      | Enable live injection.                               |
| `CANARY_AGENTS`    | Comma-separated allowlist for scoped canary rollout. |
| `CANARY_RECALL=0`  | Kill switch — disable everything instantly.          |
| `CANARY_TOP_K`     | Max memories injected per turn.                      |
| `CANARY_TIMEOUT_MS`| Per-turn recall timeout (fail-open on exceed).       |

## Status

Early but solid. Shadow runs clean, the gate reports readiness, live canary is scoped per-agent. Live injection stays off until you flip it.

## License

See [LICENSE](LICENSE).

---

*canary — the agent remembers, so you do not have to remind it.*
