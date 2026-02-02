import { Request, Response } from "express";
import { RoomService } from "../services/RoomService";
import { asyncHandler } from "../utils/asyncHandler";

export class RoomController {
  constructor(private service: RoomService) {}

  list = asyncHandler(async (_req: Request, res: Response) => {
    const data = await this.service.list();
    res.json(data);
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    const room = await this.service.get(req.params.id);
    if (!room) {
      res.status(404).json({ message: "Derslik bulunamadi" });
      return;
    }
    res.json(room);
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const { name, capacity, examCapacity, location, roomType } = req.body as {
      name?: string;
      capacity?: number;
      examCapacity?: number;
      location?: string;
      roomType?: string;
    };

    if (!name || typeof capacity !== "number") {
      res.status(400).json({ message: "Derslik adi ve kapasite zorunlu" });
      return;
    }

    const created = await this.service.create({
      name,
      capacity,
      examCapacity: typeof examCapacity === "number" ? examCapacity : null,
      location,
      roomType,
    });
    res.status(201).json(created);
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { name, capacity, examCapacity, location, roomType } = req.body as {
      name?: string;
      capacity?: number;
      examCapacity?: number;
      location?: string;
      roomType?: string;
    };

    if (!name || typeof capacity !== "number") {
      res.status(400).json({ message: "Derslik adi ve kapasite zorunlu" });
      return;
    }

    const updated = await this.service.update(req.params.id, {
      name,
      capacity,
      examCapacity: typeof examCapacity === "number" ? examCapacity : null,
      location,
      roomType,
    });
    if (!updated) {
      res.status(404).json({ message: "Derslik bulunamadi" });
      return;
    }
    res.json(updated);
  });

  delete = asyncHandler(async (req: Request, res: Response) => {
    const deleted = await this.service.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Derslik bulunamadi" });
      return;
    }
    res.status(204).send();
  });
}
