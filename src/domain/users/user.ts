export interface UserListItem {
  id: number;
  userCode: string;
  username: string;
  displayName: string;
  email: string;
  mobile: string;
  userType: string;
  isActive: boolean;
  createdAt: Date | string;
  rolesJson: string | null;
}

export interface CreatedUser {
  id: number;
  userCode: string;
  username: string;
  displayName: string;
  email: string;
  mobile: string;
  userType: string;
  isActive: boolean;
}

export interface UserStatusSnapshot {
  id: number;
  userCode: string;
  username: string;
  displayName: string;
  isActive: boolean;
}

export interface UpdatedUserStatus {
  id: number;
  userCode: string;
  isActive: boolean;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function normalizeUserEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function sanitizeUserDisplayName(displayName: string): string {
  return displayName.replace(/<[^>]*>/g, "").trim();
}

export function normalizeUserMobile(mobile: string): string {
  return mobile.replace(/\D/g, "");
}
