import { Router } from "express";
import { ExamSettingController } from "../controllers/ExamSettingController";
import { ExamSettingService } from "../services/ExamSettingService";
import { TypeormExamSettingRepository } from "../repositories/typeorm/TypeormExamSettingRepository";

const repository = new TypeormExamSettingRepository();
const service = new ExamSettingService(repository);
const controller = new ExamSettingController(service);

export const examSettingRouter = Router();

examSettingRouter.get("/", controller.list);
examSettingRouter.post("/", controller.upsert);
