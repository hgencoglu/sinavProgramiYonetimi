import { Request, Response } from "express";
import { ExamSlotService } from "../services/ExamSlotService";
import { asyncHandler } from "../utils/asyncHandler";

export class ExamSlotController {
  constructor(private service: ExamSlotService) {}

  list = asyncHandler(async (_req: Request, res: Response) => {
    const data = await this.service.list();
    res.json(data);
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    const slot = await this.service.get(req.params.id);
    if (!slot) {
      res.status(404).json({ message: "Sinav oturumu bulunamadi" });
      return;
    }
    res.json(slot);
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const { dayOfWeek, startTime, endTime } = req.body as {
      dayOfWeek?: number;
      startTime?: string;
      endTime?: string;
    };

    if (!dayOfWeek || !startTime || !endTime) {
      res.status(400).json({ message: "Gun ve saatler zorunlu" });
      return;
    }

    const created = await this.service.create({ dayOfWeek, startTime, endTime });
    res.status(201).json(created);
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { dayOfWeek, startTime, endTime } = req.body as {
      dayOfWeek?: number;
      startTime?: string;
      endTime?: string;
    };

    if (!dayOfWeek || !startTime || !endTime) {
      res.status(400).json({ message: "Gun ve saatler zorunlu" });
      return;
    }

    const updated = await this.service.update(req.params.id, {
      dayOfWeek,
      startTime,
      endTime,
    });
    if (!updated) {
      res.status(404).json({ message: "Sinav oturumu bulunamadi" });
      return;
    }
    res.json(updated);
  });

  delete = asyncHandler(async (req: Request, res: Response) => {
    const deleted = await this.service.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Sinav oturumu bulunamadi" });
      return;
    }
    res.status(204).send();
  });
}
