import type { AuthCredentials } from "../../domain/auth/auth-credentials";
import type {
  CreatedUser,
  UpdatedUserStatus,
  UserListItem,
} from "../../domain/users/user";
import type { CreateUserDto } from "./dtos/user";

export interface UserUseCases {
  listUsers(credentials: AuthCredentials): Promise<UserListItem[]>;
  createUser(
    credentials: AuthCredentials,
    data: CreateUserDto,
    ip?: string,
  ): Promise<CreatedUser>;
  setUserStatus(
    credentials: AuthCredentials,
    id: number,
    isActive: boolean,
    ip?: string,
  ): Promise<UpdatedUserStatus | undefined>;
}
