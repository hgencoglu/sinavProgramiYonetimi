import { AppDataSource } from "../../config/database";
import { LocalUser } from "../../entities/LocalUser";
import { ILocalUserRepository } from "../interfaces/ILocalUserRepository";

export class TypeormLocalUserRepository implements ILocalUserRepository {
  async authenticate(username: string, password: string): Promise<LocalUser | null> {
    const rows = await AppDataSource.query(
      `SELECT *
       FROM local_users
       WHERE username = $1
         AND is_active = true
         AND password_hash = crypt($2, password_hash)
       LIMIT 1`,
      [username, password]
    );

    if (!rows || rows.length === 0) {
      return null;
    }

    const row = rows[0] as {
      id: string;
      username: string;
      password_hash: string;
      role: string;
      is_active: boolean;
      created_at: Date;
    };

    return {
      id: row.id,
      username: row.username,
      passwordHash: row.password_hash,
      role: row.role,
      isActive: row.is_active,
      createdAt: row.created_at,
    } as LocalUser;
  }
}
