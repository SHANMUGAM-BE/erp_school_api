const test = require("node:test");
const assert = require("node:assert/strict");
const { parsePagination } = require("../dist/utility/pagination.js");
const {
  normalizeUsername,
  digitsOnly,
  stripHtml,
} = require("../dist/utility/sanitizer.js");

test("pagination clamps unsafe ranges", () => {
  assert.deepEqual(parsePagination(0, 1000), {
    page: 1,
    pageSize: 100,
    offset: 0,
  });
});

test("input helpers normalize usernames, mobile values, and markup", () => {
  assert.equal(normalizeUsername("  Admin.User "), "admin.user");
  assert.equal(digitsOnly("+1 (555) 010-9999"), "15550109999");
  assert.equal(stripHtml("<b>North</b> School"), "North School");
});
