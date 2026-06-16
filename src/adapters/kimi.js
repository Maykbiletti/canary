"use strict";

function toKimiResponse(result) {
  return {
    allow: true,
    status: result.status,
    context: result.additionalContext || "",
    canary: {
      mode: result.mode,
      injected: result.injected,
      warnings: result.warnings || [],
      metrics: result.metrics || {}
    }
  };
}

module.exports = {
  provider: "kimi",
  toHookResponse: toKimiResponse
};

