import { User } from "../../entities/User";

export interface LdapUserInput {
  ldapUid: string;
  displayName: string;
  email?: string | null;
}

export interface IUserRepository {
  upsertFromLdap(input: LdapUserInput): Promise<User>;
}
