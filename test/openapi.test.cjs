const test = require("node:test");
const assert = require("node:assert/strict");
const { openApi } = require("../dist/config/openapi.js");

function resolveReference(document, reference) {
  assert.equal(reference.startsWith("#/"), true);
  return reference
    .slice(2)
    .split("/")
    .reduce((current, key) => current && current[key], document);
}

test("OpenAPI JSON describes reusable response and error envelopes", () => {
  const document = JSON.parse(JSON.stringify(openApi));
  const schemas = document.components.schemas;

  assert.deepEqual(schemas.ApiResponse.required, [
    "status",
    "message",
    "data",
    "error",
  ]);
  assert.deepEqual(schemas.ApiError.required, ["code", "details"]);
  assert.equal(
    resolveReference(document, schemas.ApiResponse.properties.error.$ref),
    schemas.ApiError,
  );
  assert.equal(
    schemas.ApiError.properties.details.items.$ref,
    "#/components/schemas/ApiErrorDetail",
  );
});

test("every documented business operation has success and error envelopes", () => {
  const document = JSON.parse(JSON.stringify(openApi));
  let operationCount = 0;

  for (const [path, pathItem] of Object.entries(document.paths)) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (!["get", "post", "put", "patch", "delete"].includes(method))
        continue;
      operationCount += 1;

      const responses = operation.responses;
      const success = responses["200"] ?? responses["201"];
      assert.ok(success, `${method.toUpperCase()} ${path} needs a success response`);
      assert.ok(responses.default, `${method.toUpperCase()} ${path} needs an error response`);

      for (const response of Object.values(responses)) {
        const content = response.content?.["application/json"];
        assert.ok(content, `${method.toUpperCase()} ${path} response needs JSON content`);
        assert.equal(
          resolveReference(document, content.schema.$ref),
          document.components.schemas.ApiResponse,
        );
      }
    }
  }

  assert.equal(operationCount, 18);
  assert.equal(
    document.paths["/auth/logout"].post.responses["200"].description,
    "Session revoked",
  );
  assert.deepEqual(document.paths["/health"].get.servers, [{ url: "/" }]);
});
