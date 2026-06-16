# Canary Premortem

Assume Canary failed in production. These are the likely causes and the gates that prevent them.

## Tigers

1. A recall outage blocks agents.
   - Gate: fail-open is mandatory, tests must prove `decision: allow` on errors and timeouts.

2. Live context reaches every agent at once.
   - Gate: `CANARY_AGENTS` allowlist gates live injection.

3. Injected context changes the user's prompt semantics.
   - Gate: additive-only block; adapters must never rewrite prompt or answer.

4. Old fail-closed env returns.
   - Gate: runtime wrappers default to block-off behavior; Canary itself has no fail-closed mode.

## Paper Tigers

1. Shadow logs are noisy.
   - Mitigation: top-K and context caps make logs bounded.

2. A provider adapter has different field names.
   - Mitigation: each adapter maps from the same core result.

## Elephants

1. Relevance quality is a product metric, not only a test metric.
   - Action: keep a human review loop during canary soak.

2. Memory privacy boundaries must remain outside the adapter layer.
   - Action: recall backends must enforce tenant and actor scopes before returning memories.

