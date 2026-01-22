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
    private authProvider: IAuthProvider,
    private userRepository: IUserRepository
  ) {}

  async login(username: string, password: string): Promise<AuthResult> {
    const ldapUser = await this.authProvider.authenticate(username, password);
    const user = await this.userRepository.upsertFromLdap({
      ldapUid: ldapUser.uid,
      displayName: ldapUser.displayName,
      email: ldapUser.email ?? null,
    });

    const token = jwt.sign(
      { sub: user.id, ldapUid: user.ldapUid },
      env.jwtSecret,
      { expiresIn: "8h" }
    );

    return { token, user, ldapUser };
  }
}
