"use strict";

const { evaluateCanary } = require("./core");
const { loadConfig } = require("./config");
const { formatAdditionalContext } = require("./format");

module.exports = {
  evaluateCanary,
  loadConfig,
  formatAdditionalContext,
  adapters: {
    claude: require("./adapters/claude"),
    codex: require("./adapters/codex"),
    kimi: require("./adapters/kimi"),
    gemini: require("./adapters/gemini")
  }
};

