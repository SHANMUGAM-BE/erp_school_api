export interface AuditEvent {
  schoolId: string;
  userId: string;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}

export interface AuditLog {
  id: number;
  moduleName: string;
  entityName: string;
  entityId: number | string;
  actionType: string;
  oldValues: string | null;
  newValues: string | null;
  ipAddress: string | null;
  createdAt: Date | string;
}

export function moduleNameFromEntity(entity: string): string {
  return entity.split(".")[0];
}
