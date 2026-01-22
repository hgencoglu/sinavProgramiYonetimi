import { Router } from "express";
import { DepartmentController } from "../controllers/DepartmentController";
import { TypeormDepartmentRepository } from "../repositories/typeorm/TypeormDepartmentRepository";
import { DepartmentService } from "../services/DepartmentService";

const router = Router();

const repository = new TypeormDepartmentRepository();
const service = new DepartmentService(repository);
const controller = new DepartmentController(service);

router.get("/", controller.list);
router.get("/:id", controller.get);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.delete("/:id", controller.delete);

export { router as departmentRouter };
