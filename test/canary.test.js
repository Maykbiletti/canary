"use strict";

const assert = require("node:assert/strict");
const { evaluateCanary } = require("../src/core");

const sampleMemories = [
  {
    id: "m1",
    kind: "memory",
    actor: "Angel",
    preview: "Credit-history and p-codes need solid content panels, while app chrome keeps glass."
  },
  {
    id: "m2",
    kind: "message",
    actor: "Dieter",
    preview: "Canary rollout must verify kill-switch before live injection."
  }
];

async function testShadowDoesNotInject() {
  const result = await evaluateCanary({
    agent: "angel",
    provider: "claude",
    prompt: "status",
    memories: sampleMemories,
    env: {
      CANARY_ENABLED: "1",
      CANARY_SHADOW: "1",
      CANARY_LIVE: "0"
    }
  });

  assert.equal(result.decision, "allow");
  assert.equal(result.mode, "shadow");
  assert.equal(result.injected, false);
  assert.equal(result.additionalContext, "");
  assert.ok(result.wouldInject.chars > 0);
}

async function testLiveOnlyForCanaryAgent() {
  const skipped = await evaluateCanary({
    agent: "angel",
    provider: "claude",
    prompt: "status",
    memories: sampleMemories,
    env: {
      CANARY_ENABLED: "1",
      CANARY_LIVE: "1",
      CANARY_AGENTS: "dieter"
    }
  });

  assert.equal(skipped.mode, "shadow");
  assert.equal(skipped.injected, false);
  assert.equal(skipped.canarySkipped, "agent-not-allowlisted");

  const live = await evaluateCanary({
    agent: "dieter",
    provider: "claude",
    prompt: "status",
    memories: sampleMemories,
    env: {
      CANARY_ENABLED: "1",
      CANARY_LIVE: "1",
      CANARY_AGENTS: "dieter"
    }
  });

  assert.equal(live.mode, "live");
  assert.equal(live.injected, true);
  assert.match(live.additionalContext, /<canary_context>/);
  assert.match(live.additionalContext, /kill-switch/);
}

async function testKillSwitch() {
  const result = await evaluateCanary({
    agent: "dieter",
    provider: "claude",
    memories: sampleMemories,
    env: {
      CANARY_ENABLED: "1",
      CANARY_LIVE: "1",
      CANARY_KILL_SWITCH: "1"
    }
  });

  assert.equal(result.decision, "allow");
  assert.equal(result.mode, "off");
  assert.equal(result.skipped, "kill-switch");
  assert.equal(result.injected, false);
}

async function testFailOpenOnRecallError() {
  const result = await evaluateCanary({
    agent: "dieter",
    provider: "claude",
    prompt: "status",
    env: {
      CANARY_ENABLED: "1",
      CANARY_LIVE: "1",
      CANARY_AGENTS: "dieter",
      CANARY_TIMEOUT_MS: "100"
    },
    recall: async () => {
      throw new Error("hub unavailable");
    }
  });

  assert.equal(result.decision, "allow");
  assert.equal(result.status, "warn");
  assert.equal(result.injected, false);
  assert.match(result.warnings[0], /failed open/);
}

async function testCaps() {
  const result = await evaluateCanary({
    agent: "dieter",
    provider: "claude",
    prompt: "status",
    memories: [
      { id: 1, preview: "a".repeat(2000) },
      { id: 2, preview: "b".repeat(2000) }
    ],
    env: {
      CANARY_ENABLED: "1",
      CANARY_LIVE: "1",
      CANARY_AGENTS: "dieter",
      CANARY_MAX_CONTEXT_CHARS: "180"
    }
  });

  assert.equal(result.injected, true);
  assert.ok(result.additionalContext.length <= 180);
  assert.match(result.additionalContext, /capped/);
}

async function main() {
  await testShadowDoesNotInject();
  await testLiveOnlyForCanaryAgent();
  await testKillSwitch();
  await testFailOpenOnRecallError();
  await testCaps();
  console.log("canary tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

