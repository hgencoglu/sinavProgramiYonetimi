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
    
    let authUser: AuthUser | undefined;
    try {
      authUser = await provider.authenticate(username, password);
    } catch (err) {
      // Provider'dan gelen hataları yukarı fırlat
      const errorMessage = (err as Error).message;
      // AUTH_FAILED hatası zaten doğru formatta, diğerlerini de AUTH_FAILED'e çevir
      if (errorMessage !== "AUTH_FAILED" && !errorMessage.includes("LDAP konfigürasyonu") && !errorMessage.includes("baglanilamadi")) {
        console.error("Authentication provider hatasi:", { errorMessage, username, authMode });
        throw new Error("AUTH_FAILED");
      }
      throw err;
    }

    // authUser'ın geçerli olduğundan emin ol
    if (!authUser || !authUser.uid || !authUser.displayName) {
      console.error("Authentication provider gecersiz sonuc dondurdu:", { authUser, username, authMode });
      throw new Error("AUTH_FAILED");
    }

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
