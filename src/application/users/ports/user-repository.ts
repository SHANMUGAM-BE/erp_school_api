import type {
  CreatedUser,
  UpdatedUserStatus,
  UserListItem,
  UserStatusSnapshot,
} from "../../../domain/users/user";
import type { CreateUserRecord } from "../dtos/user";

export interface UserRepository {
  listUsers(schoolId: string): Promise<UserListItem[]>;
  createUser(schoolId: string, data: CreateUserRecord): Promise<CreatedUser>;
  getUser(
    schoolId: string,
    id: number,
  ): Promise<UserStatusSnapshot | undefined>;
  setUserStatus(
    schoolId: string,
    id: number,
    isActive: boolean,
  ): Promise<UpdatedUserStatus | undefined>;
}
