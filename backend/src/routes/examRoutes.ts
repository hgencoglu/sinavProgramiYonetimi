import { Router } from "express";
import { ExamController } from "../controllers/ExamController";
import { TypeormExamRepository } from "../repositories/typeorm/TypeormExamRepository";
import { ExamService } from "../services/ExamService";

const router = Router();

const repository = new TypeormExamRepository();
const service = new ExamService(repository);
const controller = new ExamController(service);

router.get("/", controller.list);
router.get("/:id", controller.get);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.delete("/:id", controller.delete);

export { router as examRouter };
