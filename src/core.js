"use strict";

const { loadConfig, normalizeAgent, isCanaryAgent } = require("./config");
const { formatAdditionalContext, formatWouldInject } = require("./format");
const { appendLiveInjectLog, buildLiveInjectRow } = require("./log");
const { postCanaryEvidence } = require("./mnemo/writeback");

function timeout(ms) {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(`canary recall timeout after ${ms}ms`)), ms);
  });
}

function withTimeout(promise, ms) {
  return Promise.race([promise, timeout(ms)]);
}

function buildQuery(input) {
  return [input.prompt, input.message, input.task, input.project]
    .filter(Boolean)
    .map((part) => String(part).trim())
    .filter(Boolean)
    .join("\n\n");
}

function baseResult(input, config, overrides = {}) {
  return {
    ok: true,
    status: "ok",
    decision: "allow",
    failOpen: true,
    agent: normalizeAgent(input.agent || config.agent),
    provider: String(input.provider || config.provider || "generic").toLowerCase(),
    mode: config.mode,
    injected: false,
    additionalContext: "",
    warnings: [],
    metrics: {
      memories: 0,
      wouldInjectChars: 0,
      injectedChars: 0
    },
    hookSpecificOutput: {
      hookEventName: input.hookEventName || "UserPromptSubmit",
      additionalContext: ""
    },
    ...overrides
  };
}

async function evaluateCanary(input = {}) {
  const config = {
    ...loadConfig(input.env || process.env),
    ...(input.config || {})
  };
  const agent = normalizeAgent(input.agent || config.agent);
  const provider = String(input.provider || config.provider || "generic").toLowerCase();
  const startedAt = Date.now();

  if (!config.enabled || config.mode === "off") {
    return baseResult({ ...input, agent, provider }, config, {
      mode: "off",
      skipped: config.disabled ? "kill-switch" : "disabled"
    });
  }

  const liveAllowed = config.mode === "live" && isCanaryAgent(agent, config.canaryAgents);
  const effectiveMode = config.mode === "live" && !liveAllowed ? "shadow" : config.mode;
  const resultBase = baseResult({ ...input, agent, provider }, { ...config, mode: effectiveMode });

  const query = buildQuery(input);
  const recall = input.recall || (async () => input.memories || []);

  let memories = [];
  try {
    memories = await withTimeout(
      Promise.resolve(
        recall({
          query,
          agent,
          provider,
          project: input.project || "",
          topK: config.topK
        })
      ),
      config.timeoutMs
    );
  } catch (error) {
    return {
      ...resultBase,
      ok: false,
      status: "warn",
      warnings: [`recall failed open: ${error.message}`],
      elapsedMs: Date.now() - startedAt
    };
  }

  const topMemories = Array.isArray(memories) ? memories.slice(0, config.topK) : [];
  const wouldInject = formatWouldInject(topMemories, {
    maxContextChars: config.maxContextChars
  });
  const additionalContext =
    effectiveMode === "live"
      ? formatAdditionalContext(topMemories, {
          maxContextChars: config.maxContextChars
        })
      : "";

  const result = {
    ...resultBase,
    mode: effectiveMode,
    canarySkipped: config.mode === "live" && !liveAllowed ? "agent-not-allowlisted" : undefined,
    injected: Boolean(additionalContext),
    additionalContext,
    wouldInject,
    metrics: {
      memories: topMemories.length,
      wouldInjectChars: wouldInject.chars,
      injectedChars: additionalContext.length,
      elapsedMs: Date.now() - startedAt
    },
    hookSpecificOutput: {
      hookEventName: input.hookEventName || "UserPromptSubmit",
      additionalContext
    }
  };
  const liveLog = appendLiveInjectLog(result, input, config, input.env || process.env);
  const liveRow = liveLog && liveLog.row
    ? liveLog.row
    : buildLiveInjectRow(result, input, config, input.env || process.env);
  const mnemoWriteback = await postCanaryEvidence(
    liveRow,
    result,
    config,
    input.env || process.env,
    input.writebackFetchImpl || input.fetchImpl || globalThis.fetch
  );
  return {
    ...result,
    liveLog,
    mnemoWriteback
  };
}

module.exports = {
  evaluateCanary,
  buildQuery
};
