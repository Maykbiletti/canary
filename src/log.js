"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

function defaultLiveLogDir() {
  return path.join(os.homedir(), ".mnemo", "canary_live_inject");
}

function dateStamp(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function runtimeId(input, env) {
  return String(
    input.runtime ||
    input.runtime_id ||
    input.session_id ||
    input.thread_id ||
    env.CANARY_RUNTIME ||
    env.CANARY_RUNTIME_ID ||
    env.CLAUDE_SESSION_ID ||
    env.CODEX_SESSION_ID ||
    env.BLUN_TELEGRAM_THREAD_ID ||
    ""
  ).trim();
}

function buildLiveInjectRow(result, input = {}, config = {}, env = process.env) {
  return {
    ts: new Date().toISOString(),
    event: input.hookEventName || "UserPromptSubmit",
    agent: result.agent || input.agent || null,
    provider: result.provider || input.provider || null,
    project: input.project || null,
    runtime: runtimeId(input, env) || null,
    mode: result.mode,
    decision: result.decision || "allow",
    status: result.status || "ok",
    injected: Boolean(result.injected),
    injected_chars: Number(result.metrics && result.metrics.injectedChars || 0),
    would_inject_chars: Number(result.metrics && result.metrics.wouldInjectChars || 0),
    top_k: Number(config.topK || 0),
    memories: Number(result.metrics && result.metrics.memories || 0),
    max_context_chars: Number(config.maxContextChars || 0),
    timeout_ms: Number(config.timeoutMs || 0),
    canary_agents: Array.isArray(config.canaryAgents) ? config.canaryAgents : [],
    canary_skipped: result.canarySkipped || null,
    warnings: result.warnings || []
  };
}

function appendLiveInjectLog(result, input = {}, config = {}, env = process.env) {
  if (!config.liveLogEnabled) {
    return { ok: true, skipped: "disabled" };
  }
  if (result.mode !== "live") {
    return { ok: true, skipped: "not-live" };
  }

  const dir = config.liveLogDir || defaultLiveLogDir();
  const file = path.join(dir, `canary-live-${dateStamp()}.jsonl`);
  const row = buildLiveInjectRow(result, input, config, env);

  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(file, `${JSON.stringify(row)}\n`, "utf8");
    return { ok: true, file, row };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

module.exports = {
  appendLiveInjectLog,
  buildLiveInjectRow,
  defaultLiveLogDir
};
