"use strict";

function toGeminiResponse(result) {
  return {
    allow: true,
    status: result.status,
    additionalContext: result.additionalContext || "",
    canary: {
      mode: result.mode,
      injected: result.injected,
      warnings: result.warnings || [],
      metrics: result.metrics || {}
    }
  };
}

module.exports = {
  provider: "gemini",
  toHookResponse: toGeminiResponse
};

