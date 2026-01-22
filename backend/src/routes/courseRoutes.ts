import { Router } from "express";
import { CourseController } from "../controllers/CourseController";
import { TypeormCourseRepository } from "../repositories/typeorm/TypeormCourseRepository";
import { CourseService } from "../services/CourseService";

const router = Router();

const repository = new TypeormCourseRepository();
const service = new CourseService(repository);
const controller = new CourseController(service);

router.get("/", controller.list);
router.get("/:id", controller.get);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.delete("/:id", controller.delete);

export { router as courseRouter };
