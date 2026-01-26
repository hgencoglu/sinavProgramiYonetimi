import ldap from "ldapjs";
import { env } from "../config/env";
import { AuthUser, IAuthProvider } from "./IAuthProvider";

export class LdapAuthProvider implements IAuthProvider {
  async authenticate(username: string, password: string): Promise<AuthUser> {
    // LDAP konfigürasyon kontrolü
    if (!env.ldap.url || !env.ldap.bindDn || !env.ldap.baseDn || !env.ldap.userFilter) {
      console.error("LDAP konfigürasyonu eksik:", {
        url: env.ldap.url ? "var" : "yok",
        bindDn: env.ldap.bindDn ? "var" : "yok",
        baseDn: env.ldap.baseDn ? "var" : "yok",
        userFilter: env.ldap.userFilter ? "var" : "yok",
      });
      throw new Error("LDAP konfigürasyonu eksik");
    }

    const client = ldap.createClient({
      url: env.ldap.url,
      timeout: 10000, // 10 saniye timeout
      connectTimeout: 10000,
    });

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
        const filter = env.ldap.userFilter.replace("{{username}}", username);
        client.search(
          env.ldap.baseDn,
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
      // Admin bind (LDAP sunucuya bağlanma)
      try {
        await bind(env.ldap.bindDn, env.ldap.bindPassword);
      } catch (err) {
        console.error("LDAP admin bind hatasi:", err);
        throw new Error("LDAP sunucuya baglanilamadi");
      }

      // Kullanıcı arama
      let userResult: { dn: string; entry: Record<string, string> };
      try {
        userResult = await searchUser();
      } catch (err) {
        console.error("LDAP kullanici arama hatasi:", err);
        throw new Error("AUTH_FAILED");
      }

      // Kullanıcı şifre doğrulama
      try {
        await bind(userResult.dn, password);
      } catch (err) {
        console.error("LDAP kullanici sifre dogrulama hatasi:", err);
        throw new Error("AUTH_FAILED");
      }

      // userResult.entry kontrolü
      if (!userResult.entry) {
        console.error("LDAP kullanici entry bulunamadi:", { dn: userResult.dn, username });
        throw new Error("AUTH_FAILED");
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
      const errorMessage = (err as Error).message;
      if (
        errorMessage.includes("LDAP kullanicisi bulunamadi") ||
        errorMessage === "AUTH_FAILED"
      ) {
        throw new Error("AUTH_FAILED");
      }
      // Diğer LDAP hatalarını logla ama güvenlik için genel mesaj döndür
      console.error("LDAP authentication hatasi:", {
        message: errorMessage,
        username: username,
      });
      throw new Error("AUTH_FAILED");
    } finally {
      try {
        client.unbind();
      } catch (unbindErr) {
        // Unbind hatası önemli değil, logla
        console.warn("LDAP unbind hatasi:", unbindErr);
      }
    }
  }
}
