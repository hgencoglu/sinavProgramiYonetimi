import ldap from "ldapjs";
import { env } from "../config/env";
import { AuthUser, IAuthProvider } from "./IAuthProvider";

export class LdapAuthProvider implements IAuthProvider {
  async authenticate(username: string, password: string): Promise<AuthUser> {
    const client = ldap.createClient({ url: env.ldap.url });

    const bind = (dn: string, credential: string) =>
      new Promise<void>((resolve, reject) => {
        client.bind(dn, credential, (err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });

    const searchUser = () =>
      new Promise<{ dn: string; entry: Record<string, string> }>((resolve, reject) => {
        const filter = env.ldap.searchFilter.replace("{{username}}", username);
        client.search(
          env.ldap.searchBase,
          { scope: "sub", filter },
          (err, res) => {
            if (err) {
              reject(err);
              return;
            }

            let found: { dn: string; entry: Record<string, string> } | null = null;

            res.on("searchEntry", (entry) => {
              const object = entry.object as Record<string, string>;
              found = { dn: entry.dn.toString(), entry: object };
            });
            res.on("error", (searchErr) => reject(searchErr));
            res.on("end", () => {
              if (!found) {
                reject(new Error("LDAP kullanicisi bulunamadi"));
                return;
              }
              resolve(found);
            });
          }
        );
      });

    try {
      await bind(env.ldap.bindDn, env.ldap.bindPassword);
      const userResult = await searchUser();
      try {
        await bind(userResult.dn, password);
      } catch (err) {
        throw new Error("LDAP_AUTH_FAILED");
      }

      const displayName =
        userResult.entry.displayName ||
        userResult.entry.cn ||
        userResult.entry.uid ||
        username;

      return {
        uid: userResult.entry.uid || username,
        displayName,
        email: userResult.entry.mail || null,
      };
    } catch (err) {
      if (String((err as Error).message).includes("LDAP kullanicisi bulunamadi")) {
        throw new Error("LDAP_AUTH_FAILED");
      }
      throw err;
    } finally {
      client.unbind();
    }
  }
}
