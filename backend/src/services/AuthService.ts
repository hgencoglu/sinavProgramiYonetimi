import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { User } from "../entities/User";
import { IUserRepository } from "../repositories/interfaces/IUserRepository";
import { AuthUser, IAuthProvider } from "./IAuthProvider";

export interface AuthResult {
  token: string;
  user: User;
  ldapUser: AuthUser;
}

export class AuthService {
  constructor(
    private ldapProvider: IAuthProvider,
    private localProvider: IAuthProvider,
    private userRepository: IUserRepository
  ) {}

  async login(username: string, password: string, authMode?: "ldap" | "local"): Promise<AuthResult> {
    // Mode'a göre provider seç
    const provider = authMode === "local" ? this.localProvider : this.ldapProvider;
    
    const authUser = await provider.authenticate(username, password);
    const user = await this.userRepository.upsertFromLdap({
      ldapUid: authUser.uid,
      displayName: authUser.displayName,
      email: authUser.email ?? null,
    });

    const token = jwt.sign(
      { sub: user.id, ldapUid: user.ldapUid },
      env.jwtSecret,
      { expiresIn: "8h" }
    );

    return { token, user, ldapUser: authUser };
  }
}
