export interface CreateSchoolDto {
  tenantId?: number;
  schoolCode: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  board?: string;
  timezone?: string;
  currency?: string;
  isActive?: boolean;
}

export interface UpdateSchoolDto {
  tenantId?: number;
  schoolCode?: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  board?: string;
  timezone?: string;
  currency?: string;
  isActive?: boolean;
}
