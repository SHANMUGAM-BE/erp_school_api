import type { PasswordVerifier } from "../../application/auth/ports/password-verifier";
import { verifyPassword } from "../../utility/crypto";

export class BcryptPasswordVerifier implements PasswordVerifier {
  verify(password: string, hash: string): Promise<boolean> {
    return verifyPassword(password, hash);
  }
}
