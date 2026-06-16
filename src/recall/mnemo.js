"use strict";

function normalizeRows(json) {
  if (Array.isArray(json)) return json;
  if (json && Array.isArray(json.rows)) return json.rows;
  if (json && Array.isArray(json.results)) return json.results;
  if (json && json.result) return normalizeRows(json.result);
  return [];
}

async function readJsonResponse(response) {
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!response.ok) {
    throw new Error(`mnemo recall ${response.status}: ${text.slice(0, 180)}`);
  }
  return normalizeRows(json);
}

async function recallFromMnemo({ query, project, topK }, options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || fetch;
  const baseUrl = String(options.baseUrl || env.CANARY_MNEMO_URL || env.MNEMO_HUB_URL || "http://127.0.0.1:7117").replace(/\/+$/, "");
  const limit = Math.max(1, Math.min(5, Number(topK || env.CANARY_TOP_K || 5)));
  const q = String(query || project || "").trim();
  if (!q) return [];

  const controller = new AbortController();
  const timeoutMs = Math.max(50, Number(options.timeoutMs || env.CANARY_TIMEOUT_MS || 3000));
  const timer = setTimeout(() => {
    try { controller.abort(); } catch {}
  }, timeoutMs);

  try {
    const getRecall = fetchImpl(
      `${baseUrl}/recall?q=${encodeURIComponent(q)}&limit=${encodeURIComponent(String(limit))}&track_access=0`,
      { method: "GET", signal: controller.signal }
    ).then(readJsonResponse);
    const postRecall = fetchImpl(
      `${baseUrl}/tool/mem_recall`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: q, project, limit, mode: "hybrid", include_journal: true, track_access: false }),
        signal: controller.signal
      }
    ).then(readJsonResponse);
    getRecall.catch(() => {});
    postRecall.catch(() => {});
    const rows = await Promise.any([getRecall, postRecall]);
    return normalizeRows(rows).slice(0, limit);
  } finally {
    clearTimeout(timer);
    try { controller.abort(); } catch {}
  }
}

module.exports = {
  normalizeRows,
  recallFromMnemo
};
