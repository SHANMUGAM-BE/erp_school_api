export const trimText = (value: string): string => value.trim();
export const normalizeUsername = (value: string): string =>
  value.trim().toLowerCase();
export const stripHtml = (value: string): string =>
  value.replace(/<[^>]*>/g, "").trim();
export const digitsOnly = (value: string): string => value.replace(/\D/g, "");
