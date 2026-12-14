import type { Request, ResponseObject, ResponseToolkit, Server } from "@hapi/hapi";
import { logger, safeErrorDiagnostics } from "../../../utility/logger";
import { mapApiError } from "./api-error-handler";
import { isApiResponse, successResponse } from "./api-response";

const securityHeaders: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://unpkg.com 'unsafe-inline'; style-src 'self' https://unpkg.com 'unsafe-inline'; connect-src 'self'",
};

function isApiRequest(path: string): boolean {
  return path === "/health" || path.startsWith("/api/v1/");
}

function isResponseObject(value: unknown): value is ResponseObject {
  return (
    typeof value === "object" &&
    value !== null &&
    "source" in value &&
    "statusCode" in value &&
    "headers" in value
  );
}

function applyHeaders(
  response: ResponseObject,
  headers: Record<string, string | string[]>,
): void {
  for (const [name, value] of Object.entries(headers)) {
    const lowerName = name.toLowerCase();
    if (
      lowerName === "content-type" ||
      lowerName === "content-length" ||
      lowerName === "transfer-encoding"
    )
      continue;
    for (const headerValue of Array.isArray(value) ? value : [value]) {
      response.header(name, headerValue, {
        append: Array.isArray(value) || lowerName === "set-cookie",
      });
    }
  }

  applySecurityHeaders(response);
}

function applySecurityHeaders(response: ResponseObject): void {
  for (const [name, value] of Object.entries(securityHeaders))
    response.header(name, value);
}

function requestDetails(request: Request, statusCode: number, code: string) {
  return {
    requestId: request.info.id,
    method: request.method.toUpperCase(),
    route: request.route?.path ?? "unmatched API route",
    statusCode,
    errorCode: code,
  };
}

function logResponse(
  request: Request,
  statusCode: number,
  code: string,
  stack?: string,
): void {
  const details = requestDetails(request, statusCode, code);
  if (statusCode >= 500) {
    logger.error("API request failed", { ...details, stack });
    return;
  }
  logger.info("API request completed", details);
}

export function registerGlobalResponseHandler(server: Server): void {
  server.ext("onPreResponse", (request, h: ResponseToolkit) => {
    const original = request.response;
    if (!isApiRequest(request.path)) {
      if (isResponseObject(original)) applySecurityHeaders(original);
      else if (
        original instanceof Error &&
        "output" in original &&
        typeof original.output === "object" &&
        original.output !== null &&
        "headers" in original.output
      ) {
        Object.assign(
          original.output.headers as Record<string, string>,
          securityHeaders,
        );
      }
      return h.continue;
    }

    if (original instanceof Error) {
      const mapped = mapApiError(original);
      const response = h.response(mapped.body).code(mapped.statusCode);
      const headers =
        "output" in original &&
        typeof original.output === "object" &&
        original.output !== null &&
        "headers" in original.output
          ? (original.output.headers as Record<string, string | string[]>)
          : {};
      applyHeaders(response, headers);
      logResponse(
        request,
        mapped.statusCode,
        mapped.code,
        mapped.internal ? safeErrorDiagnostics(original).stack : undefined,
      );
      return response;
    }

    const responseObject = isResponseObject(original) ? original : undefined;
    const originalStatus = responseObject?.statusCode ?? 200;
    const statusCode = originalStatus === 204 ? 200 : originalStatus;
    const source = responseObject?.source ?? null;
    const body = isApiResponse(source) ? source : successResponse(source);
    const response = h.response(body).code(statusCode).type("application/json");
    if (responseObject) applyHeaders(response, responseObject.headers);
    else applyHeaders(response, {});
    logResponse(request, statusCode, body.error?.code ?? "NONE");
    return response;
  });
}
