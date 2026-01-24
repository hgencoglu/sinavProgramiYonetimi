import { ILocalUserRepository } from "../repositories/interfaces/ILocalUserRepository";
import { AuthUser, IAuthProvider } from "./IAuthProvider";

export class LocalAuthProvider implements IAuthProvider {
  constructor(private repository: ILocalUserRepository) {}

  async authenticate(username: string, password: string): Promise<AuthUser> {
    const user = await this.repository.authenticate(username, password);
    if (!user) {
      throw new Error("AUTH_FAILED");
    }
    return {
      uid: `local:${user.username}`,
      displayName: user.username,
      email: null,
    };
  }
}
