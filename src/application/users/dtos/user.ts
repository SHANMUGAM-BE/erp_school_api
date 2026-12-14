export interface CreateUserDto {
  username: string;
  displayName: string;
  email: string;
  mobile: string;
  password: string;
  userType: string;
  roleId: number;
}

export interface CreateUserRecord {
  username: string;
  displayName: string;
  email: string;
  mobile: string;
  passwordHash: string;
  userType: string;
  roleId: number;
}
