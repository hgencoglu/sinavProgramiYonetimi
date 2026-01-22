import { Router } from "express";
import { RoomController } from "../controllers/RoomController";
import { TypeormRoomRepository } from "../repositories/typeorm/TypeormRoomRepository";
import { RoomService } from "../services/RoomService";

const router = Router();

const repository = new TypeormRoomRepository();
const service = new RoomService(repository);
const controller = new RoomController(service);

router.get("/", controller.list);
router.get("/:id", controller.get);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.delete("/:id", controller.delete);

export { router as roomRouter };
