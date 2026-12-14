const test = require("node:test");
const assert = require("node:assert/strict");
const {
  safeErrorDiagnostics,
} = require("../dist/utility/logger.js");

test("safe error diagnostics omit messages and bound stack frames", () => {
  const error = new Error("SQL text; password=PRIVATE_VALUE; token=PRIVATE_TOKEN");
  const details = safeErrorDiagnostics(error);

  assert.equal(details.errorName, "Error");
  assert.equal(typeof details.stack, "string");
  assert.equal(details.stack.split("\n").length <= 20, true);
  assert.equal(JSON.stringify(details).includes("PRIVATE_VALUE"), false);
  assert.equal(JSON.stringify(details).includes("PRIVATE_TOKEN"), false);
  assert.equal(JSON.stringify(details).includes("SQL text"), false);
});

test("safe error diagnostics do not retain arbitrary error names or messages", () => {
  const error = new Error("SECRET");
  error.name = `Secret\n${"x".repeat(100)}`;

  const details = safeErrorDiagnostics(error);

  assert.equal(details.errorName, "Error");
  assert.equal(JSON.stringify(details).includes("SECRET"), false);
  assert.equal(JSON.stringify(details).includes(error.name), false);
});
