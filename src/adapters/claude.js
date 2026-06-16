"use strict";

function toClaudeHookResponse(result) {
  return {
    decision: "allow",
    status: result.status,
    hookSpecificOutput: {
      hookEventName: result.hookSpecificOutput.hookEventName || "UserPromptSubmit",
      additionalContext: result.additionalContext || ""
    },
    canary: {
      mode: result.mode,
      injected: result.injected,
      warnings: result.warnings || [],
      metrics: result.metrics || {}
    }
  };
}

module.exports = {
  provider: "claude",
  toHookResponse: toClaudeHookResponse
};

