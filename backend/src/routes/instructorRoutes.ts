import { Router } from "express";
import { InstructorController } from "../controllers/InstructorController";
import { TypeormInstructorRepository } from "../repositories/typeorm/TypeormInstructorRepository";
import { InstructorService } from "../services/InstructorService";

const router = Router();

const repository = new TypeormInstructorRepository();
const service = new InstructorService(repository);
const controller = new InstructorController(service);

router.get("/", controller.list);
router.get("/:id", controller.get);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.delete("/:id", controller.delete);

export { router as instructorRouter };
