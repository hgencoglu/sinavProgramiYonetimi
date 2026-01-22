import { Router } from "express";
import { AuthController } from "../controllers/AuthController";
import { LdapAuthProvider } from "../services/LdapAuthProvider";
import { AuthService } from "../services/AuthService";
import { TypeormUserRepository } from "../repositories/typeorm/TypeormUserRepository";

const router = Router();

const authProvider = new LdapAuthProvider();
const userRepository = new TypeormUserRepository();
const authService = new AuthService(authProvider, userRepository);
const authController = new AuthController(authService);

router.post("/login", authController.login);

export { router as authRouter };
