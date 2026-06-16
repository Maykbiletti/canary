"use strict";

function cleanText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeMemory(memory, index) {
  if (typeof memory === "string") {
    return {
      id: String(index + 1),
      kind: "memory",
      title: "",
      text: cleanText(memory)
    };
  }

  return {
    id: String(memory.id || memory.ref_id || index + 1),
    kind: cleanText(memory.kind || memory.surface || "memory"),
    title: cleanText(memory.title || memory.topic || memory.actor || ""),
    text: cleanText(memory.preview || memory.text || memory.summary || memory.content || "")
  };
}

function capText(text, maxChars) {
  if (!maxChars || text.length <= maxChars) {
    return text;
  }

  const suffix = "\n[canary: capped]";
  const bodyLimit = Math.max(0, maxChars - suffix.length);
  return `${text.slice(0, bodyLimit).trimEnd()}${suffix}`.slice(0, maxChars);
}

function formatAdditionalContext(memories, options = {}) {
  const maxChars = options.maxContextChars || 2000;
  const rows = memories.map(normalizeMemory).filter((row) => row.text);

  if (rows.length === 0) {
    return "";
  }

  const lines = [
    "<canary_context>",
    "Use this as additive background only. Do not quote it unless the user asks.",
    ""
  ];

  rows.forEach((row, index) => {
    const label = row.title ? `${row.kind}:${row.title}` : row.kind;
    lines.push(`${index + 1}. [${label} #${row.id}] ${row.text}`);
  });

  lines.push("</canary_context>");
  return capText(lines.join("\n"), maxChars);
}

function formatWouldInject(memories, options = {}) {
  const context = formatAdditionalContext(memories, options);
  return {
    chars: context.length,
    preview: context.slice(0, 300)
  };
}

module.exports = {
  cleanText,
  normalizeMemory,
  capText,
  formatAdditionalContext,
  formatWouldInject
};
