"use strict";

function stripTrailingSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

function buildIngestUrl(config = {}) {
  const explicit = stripTrailingSlash(config.mnemoIngestUrl);
  if (explicit) {
    return explicit;
  }

  let base = stripTrailingSlash(config.mnemoUrl || "");
  if (!base) {
    return "";
  }
  if (base.endsWith("/tool")) {
    base = base.slice(0, -"/tool".length);
  }
  return `${base}/ingest`;
}

function buildSourceRef(row = {}) {
  return [
    row.agent || "unknown",
    row.runtime || "unknown-runtime",
    row.ts || new Date().toISOString()
  ].join(":");
}

function buildCanaryEvidenceEvent(row = {}, result = {}) {
  const injected = Boolean(row.injected);
  const memories = Number(row.memories || 0);
  const injectedChars = Number(row.injected_chars || 0);
  const mode = row.mode || result.mode || "unknown";
  const agent = row.agent || result.agent || "canary";
  const project = row.project || null;

  return {
    kind: "canary_evidence",
    source: "blun-cortex/canary",
    source_ref: buildSourceRef(row),
    occurred_at: row.ts || new Date().toISOString(),
    actor: agent,
    topic: "cortex:canary",
    importance: injected ? 7 : 4,
    text: [
      `Canary ${mode} ${injected ? "injected" : "did not inject"} context for ${agent}.`,
      `memories=${memories}; injected_chars=${injectedChars}; project=${project || "none"}.`
    ].join(" "),
    meta: {
      project,
      provider: row.provider || result.provider || null,
      runtime: row.runtime || null,
      event: row.event || null,
      mode,
      injected,
      injected_chars: injectedChars,
      would_inject_chars: Number(row.would_inject_chars || 0),
      memories,
      top_k: Number(row.top_k || 0),
      max_context_chars: Number(row.max_context_chars || 0),
      timeout_ms: Number(row.timeout_ms || 0),
      canary_agents: row.canary_agents || [],
      canary_skipped: row.canary_skipped || null,
      warnings: row.warnings || []
    }
  };
}

function withTimeout(fetchImpl, url, options, timeoutMs) {
  if (typeof AbortController === "undefined") {
    return fetchImpl(url, options);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetchImpl(url, { ...options, signal: controller.signal })
    .finally(() => clearTimeout(timer));
}

async function postCanaryEvidence(row, result, config = {}, env = process.env, fetchImpl = globalThis.fetch) {
  if (!config.mnemoWritebackEnabled) {
    return { ok: true, skipped: "disabled" };
  }
  if (!row) {
    return { ok: true, skipped: "no-log-row" };
  }
  if (row.mode !== "live") {
    return { ok: true, skipped: "not-live" };
  }
  if (typeof fetchImpl !== "function") {
    return { ok: false, skipped: "fetch-unavailable" };
  }

  const url = buildIngestUrl(config);
  if (!url) {
    return { ok: false, skipped: "missing-ingest-url" };
  }

  const event = buildCanaryEvidenceEvent(row, result);
  const tenant = config.mnemoTenant || env.CANARY_MNEMO_TENANT || env.MNEMO_TENANT || "";
  const headers = {
    "content-type": "application/json"
  };
  if (tenant) {
    headers["X-Tenant-Id"] = tenant;
  }

  try {
    const response = await withTimeout(
      fetchImpl,
      url,
      {
        method: "POST",
        headers,
        body: JSON.stringify(event)
      },
      Number(config.writebackTimeoutMs || 1200)
    );

    if (!response || !response.ok) {
      return {
        ok: false,
        status: response && response.status || 0,
        error: `mnemo ingest returned ${response && response.status || "no-response"}`
      };
    }

    return {
      ok: true,
      url,
      status: response.status || 200,
      source_ref: event.source_ref
    };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

module.exports = {
  buildIngestUrl,
  buildCanaryEvidenceEvent,
  postCanaryEvidence
};
