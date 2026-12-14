export interface ApiErrorDetails {
  field?: string;
  message: string;
}

export interface ApiError {
  code: string;
  details: ApiErrorDetails[] | null;
}

export interface ApiResponse<T> {
  status: boolean;
  message: string;
  data: T | null;
  error: ApiError | null;
}

const SUCCESS_MESSAGE = "Request completed successfully";

export function successResponse<T>(
  data: T,
  message = SUCCESS_MESSAGE,
): ApiResponse<T> {
  return {
    status: true,
    message,
    data: data === undefined ? null : data,
    error: null,
  };
}

export function errorResponse(
  message = "Something went wrong",
  code = "INTERNAL_SERVER_ERROR",
  details: ApiErrorDetails[] | null = null,
): ApiResponse<null> {
  return {
    status: false,
    message,
    data: null,
    error: { code, details },
  };
}

export function validationErrorResponse(
  details: ApiErrorDetails[] = [],
): ApiResponse<null> {
  return errorResponse("Validation failed", "VALIDATION_ERROR", details);
}

export function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  if (typeof value !== "object" || value === null) return false;
  const response = value as Record<string, unknown>;
  return (
    typeof response.status === "boolean" &&
    typeof response.message === "string" &&
    "data" in response &&
    "error" in response
  );
}
