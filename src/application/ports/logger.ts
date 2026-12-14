export interface ApplicationLogger {
  info(message: string, details?: unknown): void;
  error(message: string, details?: unknown): void;
}
