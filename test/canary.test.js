"use strict";

const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { evaluateCanary } = require("../src/core");
const { buildRecallEndpoints } = require("../src/recall/mnemo");
const {
  buildIngestUrl,
  buildCanaryEvidenceEvent,
  postCanaryEvidence
} = require("../src/mnemo/writeback");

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
      CANARY_LIVE: "0",
      CANARY_LIVE_LOG: "0"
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
      CANARY_AGENTS: "dieter",
      CANARY_LIVE_LOG: "0"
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
      CANARY_AGENTS: "dieter",
      CANARY_LIVE_LOG: "0"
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
      CANARY_KILL_SWITCH: "1",
      CANARY_LIVE_LOG: "0"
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
      CANARY_TIMEOUT_MS: "100",
      CANARY_LIVE_LOG: "0"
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
      CANARY_MAX_CONTEXT_CHARS: "180",
      CANARY_LIVE_LOG: "0"
    }
  });

  assert.equal(result.injected, true);
  assert.ok(result.additionalContext.length <= 180);
  assert.match(result.additionalContext, /capped/);
}

async function testLiveLog() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "canary-live-log-"));
  const result = await evaluateCanary({
    agent: "dieter",
    provider: "claude",
    project: "apps.blun.ai:wizard2",
    prompt: "verify live log",
    runtime: "test-runtime",
    memories: sampleMemories,
    env: {
      CANARY_ENABLED: "1",
      CANARY_LIVE: "1",
      CANARY_AGENTS: "dieter",
      CANARY_LIVE_LOG: "1",
      CANARY_LIVE_LOG_DIR: dir
    }
  });

  assert.equal(result.injected, true);
  assert.equal(result.liveLog.ok, true);
  assert.ok(fs.existsSync(result.liveLog.file));
  const row = JSON.parse(fs.readFileSync(result.liveLog.file, "utf8").trim());
  assert.equal(row.agent, "dieter");
  assert.equal(row.mode, "live");
  assert.equal(row.injected, true);
  assert.ok(row.injected_chars > 0);
  assert.equal(row.top_k, 5);
  assert.equal(row.runtime, "test-runtime");
}

function testMnemoEndpointMapping() {
  assert.deepEqual(
    buildRecallEndpoints("http://127.0.0.1:7117"),
    {
      getRecall: "http://127.0.0.1:7117/recall",
      postMemRecall: "http://127.0.0.1:7117/tool/mem_recall"
    }
  );
  assert.deepEqual(
    buildRecallEndpoints("https://listing.blun.ai/mnemo/tool/"),
    {
      getRecall: "https://listing.blun.ai/mnemo/recall",
      postMemRecall: "https://listing.blun.ai/mnemo/tool/mem_recall"
    }
  );
  assert.deepEqual(
    buildRecallEndpoints("https://listing.blun.ai/mnemo"),
    {
      getRecall: "https://listing.blun.ai/mnemo/recall",
      postMemRecall: "https://listing.blun.ai/mnemo/tool/mem_recall"
    }
  );
}

function testMnemoIngestMapping() {
  assert.equal(buildIngestUrl({ mnemoUrl: "http://127.0.0.1:7117" }), "http://127.0.0.1:7117/ingest");
  assert.equal(
    buildIngestUrl({ mnemoUrl: "https://listing.blun.ai/mnemo/tool/" }),
    "https://listing.blun.ai/mnemo/ingest"
  );
  assert.equal(
    buildIngestUrl({ mnemoIngestUrl: "https://example.test/custom/ingest/" }),
    "https://example.test/custom/ingest"
  );
}

async function testMnemoWriteback() {
  const row = {
    ts: "2026-06-16T21:20:27.391Z",
    event: "UserPromptSubmit",
    agent: "dieter",
    provider: "claude",
    project: "apps.blun.ai:wizard2",
    runtime: "test-runtime",
    mode: "live",
    injected: true,
    injected_chars: 512,
    would_inject_chars: 700,
    top_k: 5,
    memories: 5,
    max_context_chars: 2000,
    timeout_ms: 3000,
    canary_agents: ["dieter"],
    warnings: []
  };
  const event = buildCanaryEvidenceEvent(row, { agent: "dieter", mode: "live" });
  assert.equal(event.kind, "canary_evidence");
  assert.equal(event.importance, 7);
  assert.match(event.text, /injected context/);

  const calls = [];
  const result = await postCanaryEvidence(
    row,
    { agent: "dieter", mode: "live" },
    {
      mnemoWritebackEnabled: true,
      mnemoUrl: "https://listing.blun.ai/mnemo/tool/",
      mnemoTenant: "cortex",
      writebackTimeoutMs: 100
    },
    {},
    async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 200 };
    }
  );

  assert.equal(result.ok, true);
  assert.equal(calls[0].url, "https://listing.blun.ai/mnemo/ingest");
  assert.equal(calls[0].options.headers["X-Tenant-Id"], "cortex");
  const payload = JSON.parse(calls[0].options.body);
  assert.equal(payload.kind, "canary_evidence");
  assert.equal(payload.meta.runtime, "test-runtime");
}

async function testMnemoWritebackWithoutLiveLog() {
  const calls = [];
  const result = await evaluateCanary({
    agent: "dieter",
    provider: "claude",
    project: "apps.blun.ai:wizard2",
    runtime: "runtime-without-file-log",
    prompt: "verify writeback",
    memories: sampleMemories,
    env: {
      CANARY_ENABLED: "1",
      CANARY_LIVE: "1",
      CANARY_AGENTS: "dieter",
      CANARY_LIVE_LOG: "0",
      CANARY_MNEMO_WRITEBACK: "1",
      CANARY_MNEMO_URL: "https://listing.blun.ai/mnemo/tool/",
      CANARY_MNEMO_TENANT: "cortex"
    },
    writebackFetchImpl: async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 200 };
    }
  });

  assert.equal(result.liveLog.skipped, "disabled");
  assert.equal(result.mnemoWriteback.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://listing.blun.ai/mnemo/ingest");
  const payload = JSON.parse(calls[0].options.body);
  assert.equal(payload.meta.runtime, "runtime-without-file-log");
}

async function main() {
  testMnemoEndpointMapping();
  testMnemoIngestMapping();
  await testMnemoWriteback();
  await testMnemoWritebackWithoutLiveLog();
  await testShadowDoesNotInject();
  await testLiveOnlyForCanaryAgent();
  await testKillSwitch();
  await testFailOpenOnRecallError();
  await testCaps();
  await testLiveLog();
  console.log("canary tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
