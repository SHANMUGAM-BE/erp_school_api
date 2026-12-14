import type { PasswordHasher } from "../../application/users/ports/password-hasher";
import { hashPassword } from "../../utility/crypto";

export class BcryptPasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return hashPassword(password);
  }
}
