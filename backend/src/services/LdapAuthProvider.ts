import ldap from "ldapjs";
import { env } from "../config/env";
import { AuthUser, IAuthProvider } from "./IAuthProvider";

export class LdapAuthProvider implements IAuthProvider {
  async authenticate(username: string, password: string): Promise<AuthUser> {
    const normalizedUsername = username.includes("@")
      ? username.split("@")[0]
      : username;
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
        const filter = env.ldap.userFilter.replace("{{username}}", normalizedUsername);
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
              // LDAP entry'yi parse et
              // entry.object undefined olabilir, entry.pojson() kullan veya attributes'ı manuel parse et
              let parsedEntry: Record<string, string> = {};
              
              try {
                // Önce pojson() metodunu dene (varsa)
                if (typeof entry.pojson === 'function') {
                  const rawObject = entry.pojson();
                  for (const [key, value] of Object.entries(rawObject || {})) {
                    if (Array.isArray(value)) {
                      parsedEntry[key] = value.length > 0 ? String(value[0]) : "";
                    } else if (value !== undefined && value !== null) {
                      parsedEntry[key] = String(value);
                    }
                  }
                } else if (entry.object) {
                  // entry.object kullan
                  const rawObject = entry.object as Record<string, unknown>;
                  for (const [key, value] of Object.entries(rawObject)) {
                    if (Array.isArray(value)) {
                      parsedEntry[key] = value.length > 0 ? String(value[0]) : "";
                    } else if (value !== undefined && value !== null) {
                      parsedEntry[key] = String(value);
                    }
                  }
                } else if (entry.attributes) {
                  // attributes array'inden parse et
                  entry.attributes.forEach((attr: { type: string; values: Buffer[] | string[] }) => {
                    if (attr.values && attr.values.length > 0) {
                      parsedEntry[attr.type] = String(attr.values[0]);
                    }
                  });
                }
              } catch (parseErr) {
                console.error("LDAP entry parse hatasi:", parseErr);
              }
              
              found = { dn: entry.dn.toString(), entry: parsedEntry };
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
      if (!userResult || !userResult.entry || Object.keys(userResult.entry).length === 0) {
        console.error("LDAP kullanici entry bulunamadi veya bos:", { 
          dn: userResult?.dn, 
          username: normalizedUsername,
          entry: userResult?.entry,
          entryKeys: userResult?.entry ? Object.keys(userResult.entry) : [],
          userResultType: typeof userResult,
          userResultKeys: userResult ? Object.keys(userResult) : []
        });
        throw new Error("AUTH_FAILED");
      }
      
      // Debug: entry içeriğini logla
      console.log("LDAP kullanici entry bulundu:", {
        dn: userResult.dn,
        username: normalizedUsername,
        username: normalizedUsername,
        entryKeys: Object.keys(userResult.entry),
        sampleEntry: Object.fromEntries(Object.entries(userResult.entry).slice(0, 5)) // İlk 5 key'i göster
      });

      const displayName =
        userResult.entry.displayName ||
        userResult.entry.cn ||
        userResult.entry.uid ||
        normalizedUsername;

      return {
        uid: userResult.entry.uid || normalizedUsername,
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
        username: normalizedUsername,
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
