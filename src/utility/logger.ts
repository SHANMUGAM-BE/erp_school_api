export function safeErrorDiagnostics(error: unknown): {
  errorName: string;
  stack?: string;
} {
  if (!(error instanceof Error)) return { errorName: "UnknownError" };

  const errorName = /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(error.name)
    ? error.name
    : "Error";
  const frames = error.stack
    ?.split(/\r?\n/)
    .slice(1)
    .filter((line) => /^\s+at\s/.test(line))
    .slice(0, 20);
  const stack = frames?.length ? frames.join("\n") : undefined;

  return stack ? { errorName, stack } : { errorName };
}

export const logger = {
  info: (message: string, details?: unknown): void =>
    console.info(
      JSON.stringify({
        level: "info",
        message,
        details,
        at: new Date().toISOString(),
      }),
    ),
  error: (message: string, details?: unknown): void =>
    console.error(
      JSON.stringify({
        level: "error",
        message,
        details,
        at: new Date().toISOString(),
      }),
    ),
};
