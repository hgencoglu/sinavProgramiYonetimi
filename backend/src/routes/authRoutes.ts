import { Router } from "express";
import { AuthController } from "../controllers/AuthController";
import { env } from "../config/env";
import { CompositeAuthProvider } from "../services/CompositeAuthProvider";
import { LdapAuthProvider } from "../services/LdapAuthProvider";
import { AuthService } from "../services/AuthService";
import { TypeormUserRepository } from "../repositories/typeorm/TypeormUserRepository";
import { LocalAuthProvider } from "../services/LocalAuthProvider";
import { TypeormLocalUserRepository } from "../repositories/typeorm/TypeormLocalUserRepository";
import { IAuthProvider } from "../services/IAuthProvider";

const router = Router();

const mode = env.authMode.toLowerCase();
const providers: IAuthProvider[] = [];

if (mode === "local") {
  providers.push(new LocalAuthProvider(new TypeormLocalUserRepository()));
} else if (mode === "both") {
  providers.push(
    new LdapAuthProvider(),
    new LocalAuthProvider(new TypeormLocalUserRepository())
  );
} else {
  providers.push(new LdapAuthProvider());
}

const authProvider = new CompositeAuthProvider(providers);
const userRepository = new TypeormUserRepository();
const authService = new AuthService(authProvider, userRepository);
const authController = new AuthController(authService);

router.post("/login", authController.login);

export { router as authRouter };
