import { Request, Response } from "express";
import { AuthService } from "../services/AuthService";
import { asyncHandler } from "../utils/asyncHandler";

export class AuthController {
  constructor(private service: AuthService) {}

  login = asyncHandler(async (req: Request, res: Response) => {
    const { username, password } = req.body as {
      username?: string;
      password?: string;
    };

    if (!username || !password) {
      res.status(400).json({ message: "Kullanici adi ve sifre zorunlu" });
      return;
    }

    try {
      const result = await this.service.login(username, password);
      res.json(result);
    } catch (err) {
      if ((err as Error).message === "LDAP_AUTH_FAILED") {
        res.status(401).json({ message: "Giris basarisiz" });
        return;
      }
      throw err;
    }
  });
}
