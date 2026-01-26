import { Request, Response } from "express";
import { AuthService } from "../services/AuthService";
import { asyncHandler } from "../utils/asyncHandler";

export class AuthController {
  constructor(private service: AuthService) {}

  login = asyncHandler(async (req: Request, res: Response) => {
    const { username, password, authMode } = req.body as {
      username?: string;
      password?: string;
      authMode?: "ldap" | "local";
    };

    if (!username || !password) {
      res.status(400).json({ message: "Kullanici adi ve sifre zorunlu" });
      return;
    }

    try {
      const result = await this.service.login(username, password, authMode);
      res.json(result);
    } catch (err) {
      const errorMessage = (err as Error).message;
      
      if (errorMessage === "AUTH_FAILED") {
        res.status(401).json({ message: "Kullanici adi veya sifre hatali" });
        return;
      }
      
      // LDAP konfigürasyon hataları için 500 döndür
      if (errorMessage.includes("LDAP konfigürasyonu") || errorMessage.includes("baglanilamadi")) {
        console.error("LDAP konfigürasyon hatasi:", errorMessage);
        res.status(500).json({ message: "LDAP yapilandirma hatasi" });
        return;
      }
      
      // Diğer hatalar için genel mesaj
      console.error("Authentication hatasi:", errorMessage);
      throw err;
    }
  });
}
