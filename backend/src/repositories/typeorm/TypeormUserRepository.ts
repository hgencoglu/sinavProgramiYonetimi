import { AppDataSource } from "../../config/database";
import { User } from "../../entities/User";
import { IUserRepository, LdapUserInput } from "../interfaces/IUserRepository";

export class TypeormUserRepository implements IUserRepository {
  private repository = AppDataSource.getRepository(User);

  async upsertFromLdap(input: LdapUserInput): Promise<User> {
    const existing = await this.repository.findOne({
      where: { ldapUid: input.ldapUid },
    });

    if (existing) {
      existing.displayName = input.displayName;
      existing.email = input.email ?? null;
      return this.repository.save(existing);
    }

    const entity = this.repository.create({
      ldapUid: input.ldapUid,
      displayName: input.displayName,
      email: input.email ?? null,
    });
    return this.repository.save(entity);
  }
}
