export interface School {
  id: number;
  tenantId?: number;
  schoolCode: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  board?: string;
  timezone?: string;
  currency?: string;
  isActive: boolean;
  createdAt?: Date | string;
}

export function normalizeSchoolCode(schoolCode: string): string {
  return schoolCode.trim().toUpperCase();
}

export function sanitizeSchoolName(name: string): string {
  return name.replace(/<[^>]*>/g, "").trim();
}
