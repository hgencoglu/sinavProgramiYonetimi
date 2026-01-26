import { Router } from "express";
import { AuthController } from "../controllers/AuthController";
import { LdapAuthProvider } from "../services/LdapAuthProvider";
import { AuthService } from "../services/AuthService";
import { TypeormUserRepository } from "../repositories/typeorm/TypeormUserRepository";
import { LocalAuthProvider } from "../services/LocalAuthProvider";
import { TypeormLocalUserRepository } from "../repositories/typeorm/TypeormLocalUserRepository";

const router = Router();

// Her zaman hem LDAP hem Local provider'ları oluştur
// Frontend'den gelen mode parametresine göre seçim yapılacak
const ldapProvider = new LdapAuthProvider();
const localProvider = new LocalAuthProvider(new TypeormLocalUserRepository());

const userRepository = new TypeormUserRepository();
const authService = new AuthService(ldapProvider, localProvider, userRepository);
const authController = new AuthController(authService);

router.post("/login", authController.login);

export { router as authRouter };
