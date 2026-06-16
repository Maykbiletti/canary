"use strict";

function toCodexResponse(result) {
  return {
    decision: "allow",
    status: result.status,
    additional_context: result.additionalContext || "",
    canary: {
      mode: result.mode,
      injected: result.injected,
      warnings: result.warnings || [],
      metrics: result.metrics || {}
    }
  };
}

module.exports = {
  provider: "codex",
  toHookResponse: toCodexResponse
};

