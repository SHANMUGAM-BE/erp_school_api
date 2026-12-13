import type { Server } from "@hapi/hapi";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { env } from "../config/env";
import { openApi } from "../config/openapi";

export function registerDocsRoutes(server: Server) {
  server.route({
    method: "GET",
    path: "/openapi.json",
    options: { auth: false },
    handler: (_request, h) => h.response(openApi).type("application/json"),
  });
  if (!env.DOCS_ENABLED || env.NODE_ENV === "production") return;
  const scalarDist = dirname(require.resolve("@scalar/api-reference"));
  const scalarJavascript = readFileSync(
    join(scalarDist, "browser", "standalone.js"),
  );
  const scalarStylesheet = readFileSync(join(scalarDist, "style.css"));
  server.route({
    method: "GET",
    path: "/docs",
    options: { auth: false },
    handler: (_request, h) =>
      h
        .response(
          `<!doctype html><html lang="en"><head><title>School ERP API | Scalar</title><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/docs/scalar.css"></head><body><script id="api-reference" data-url="/openapi.json" data-configuration='{"layout":"modern"}'></script><script src="/docs/scalar.js"></script></body></html>`,
        )
        .type("text/html"),
  });
  server.route({
    method: "GET",
    path: "/docs/scalar.js",
    options: { auth: false },
    handler: (_request, h) =>
      h.response(scalarJavascript).type("application/javascript"),
  });
  server.route({
    method: "GET",
    path: "/docs/scalar.css",
    options: { auth: false },
    handler: (_request, h) => h.response(scalarStylesheet).type("text/css"),
  });
  server.route({
    method: "GET",
    path: "/swagger",
    options: { auth: false },
    handler: (_request, h) =>
      h
        .response(
          `<!doctype html><html><head><title>School ERP Swagger</title><meta charset="utf-8"><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist/swagger-ui.css"></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger-ui'});</script></body></html>`,
        )
        .type("text/html"),
  });
}
