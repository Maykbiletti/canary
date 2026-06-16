#!/usr/bin/env node
"use strict";

const { evaluateCanary } = require("../src/core");
const adapters = require("../src/index").adapters;

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

async function main() {
  const raw = await readStdin();
  const input = raw.trim() ? JSON.parse(raw) : {};
  const provider = String(input.provider || process.env.CANARY_PROVIDER || "generic").toLowerCase();
  const result = await evaluateCanary({
    ...input,
    provider,
    recall: async () => input.memories || []
  });

  const adapter = adapters[provider];
  const output = adapter ? adapter.toHookResponse(result) : result;
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}

main().catch((error) => {
  process.stdout.write(
    `${JSON.stringify(
      {
        decision: "allow",
        status: "warn",
        failOpen: true,
        warnings: [`canary cli failed open: ${error.message}`],
        hookSpecificOutput: {
          hookEventName: "UserPromptSubmit",
          additionalContext: ""
        }
      },
      null,
      2
    )}\n`
  );
  process.exit(0);
});

