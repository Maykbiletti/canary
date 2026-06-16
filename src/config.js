"use strict";

const DEFAULTS = Object.freeze({
  topK: 5,
  maxContextChars: 2000,
  timeoutMs: 3000,
  writebackTimeoutMs: 1200,
  agent: "unknown",
  provider: "generic",
  mnemoUrl: "http://127.0.0.1:7117"
});

function normalizeAgent(value) {
  return String(value || DEFAULTS.agent)
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
}

function boolEnv(env, name, fallback) {
  const raw = env[name];
  if (raw === undefined || raw === null || raw === "") {
    return Boolean(fallback);
  }

  const value = String(raw).trim().toLowerCase();
  if (["0", "false", "off", "no", "disabled"].includes(value)) {
    return false;
  }
  if (["1", "true", "on", "yes", "enabled"].includes(value)) {
    return true;
  }

  return Boolean(fallback);
}

function intEnv(env, name, fallback) {
  const raw = env[name];
  if (raw === undefined || raw === null || raw === "") {
    return fallback;
  }

  const value = Number.parseInt(String(raw), 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function listEnv(env, name, fallback) {
  const raw = env[name];
  if (raw === undefined || raw === null || raw === "") {
    return fallback || [];
  }

  return String(raw)
    .split(",")
    .map(normalizeAgent)
    .filter(Boolean);
}

function pickCanaryAgents(env) {
  const mnemoAgents = listEnv(env, "MNEMO_AMBIENT_RECALL_CANARY_AGENTS", []);
  return listEnv(env, "CANARY_AGENTS", mnemoAgents);
}

function loadConfig(env = process.env) {
  const mnemoEnabledDefault = boolEnv(env, "MNEMO_AMBIENT_RECALL", true);
  const canaryEnabled = boolEnv(env, "CANARY_ENABLED", mnemoEnabledDefault);
  const disabled =
    boolEnv(env, "CANARY_DISABLED", false) ||
    boolEnv(env, "CANARY_KILL_SWITCH", false) ||
    boolEnv(env, "MNEMO_AMBIENT_RECALL_DISABLED", false) ||
    boolEnv(env, "MNEMO_AMBIENT_RECALL_KILL_SWITCH", false);

  const live =
    boolEnv(env, "CANARY_LIVE", false) ||
    boolEnv(env, "CANARY_INJECT", false) ||
    boolEnv(env, "MNEMO_AMBIENT_RECALL_LIVE", false) ||
    boolEnv(env, "MNEMO_AMBIENT_RECALL_INJECT", false) ||
    String(env.CANARY_MODE || "").toLowerCase() === "live";

  const shadow =
    boolEnv(env, "CANARY_SHADOW", boolEnv(env, "MNEMO_AMBIENT_RECALL_SHADOW", true)) ||
    String(env.CANARY_MODE || "").toLowerCase() === "shadow";

  const enabled = canaryEnabled && !disabled;
  const mode = !enabled ? "off" : live ? "live" : shadow ? "shadow" : "off";

  return {
    enabled,
    disabled,
    mode,
    live,
    shadow,
    agent: normalizeAgent(env.CANARY_AGENT || env.MNEMO_AGENT || env.AGENT_NAME),
    provider: String(env.CANARY_PROVIDER || env.AGENT_PROVIDER || DEFAULTS.provider).toLowerCase(),
    canaryAgents: pickCanaryAgents(env),
    topK: intEnv(env, "CANARY_TOP_K", DEFAULTS.topK),
    maxContextChars: intEnv(env, "CANARY_MAX_CONTEXT_CHARS", DEFAULTS.maxContextChars),
    timeoutMs: intEnv(env, "CANARY_TIMEOUT_MS", DEFAULTS.timeoutMs),
    writebackTimeoutMs: intEnv(env, "CANARY_MNEMO_WRITEBACK_TIMEOUT_MS", DEFAULTS.writebackTimeoutMs),
    mnemoUrl: String(
      env.CANARY_MNEMO_URL ||
      env.MNEMO_AMBIENT_RECALL_URL ||
      env.MNEMO_AMBIENT_HUB_URL ||
      env.MNEMO_HUB_URL ||
      env.MNEMO_HOST ||
      DEFAULTS.mnemoUrl
    ).replace(/\/+$/, ""),
    liveLogEnabled: boolEnv(env, "CANARY_LIVE_LOG", boolEnv(env, "MNEMO_AMBIENT_RECALL_LIVE_LOG", true)),
    liveLogDir: env.CANARY_LIVE_LOG_DIR ||
      env.CANARY_LOG_DIR ||
      env.MNEMO_AMBIENT_RECALL_LIVE_LOG_DIR ||
      env.MNEMO_CANARY_LIVE_LOG_DIR ||
      "",
    mnemoWritebackEnabled: boolEnv(env, "CANARY_MNEMO_WRITEBACK", boolEnv(env, "MNEMO_CANARY_WRITEBACK", false)),
    mnemoIngestUrl: String(env.CANARY_MNEMO_INGEST_URL || env.MNEMO_INGEST_URL || "").trim(),
    mnemoTenant: String(env.CANARY_MNEMO_TENANT || env.MNEMO_TENANT || env.MNEMO_OWNER_NAME || "").trim()
  };
}

function isCanaryAgent(agent, canaryAgents) {
  const normalized = normalizeAgent(agent);
  if (!canaryAgents || canaryAgents.length === 0) {
    return true;
  }
  return canaryAgents.map(normalizeAgent).includes(normalized);
}

module.exports = {
  DEFAULTS,
  normalizeAgent,
  boolEnv,
  intEnv,
  listEnv,
  loadConfig,
  isCanaryAgent
};
