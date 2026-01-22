import { Router } from "express";
import { ExamSlotController } from "../controllers/ExamSlotController";
import { TypeormExamSlotRepository } from "../repositories/typeorm/TypeormExamSlotRepository";
import { ExamSlotService } from "../services/ExamSlotService";

const router = Router();

const repository = new TypeormExamSlotRepository();
const service = new ExamSlotService(repository);
const controller = new ExamSlotController(service);

router.get("/", controller.list);
router.get("/:id", controller.get);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.delete("/:id", controller.delete);

export { router as examSlotRouter };
