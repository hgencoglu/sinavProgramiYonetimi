import { LocalUser } from "../../entities/LocalUser";

export interface ILocalUserRepository {
  authenticate(username: string, password: string): Promise<LocalUser | null>;
}
