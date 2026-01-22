import { Request, Response } from "express";
import { InstructorService } from "../services/InstructorService";
import { asyncHandler } from "../utils/asyncHandler";

export class InstructorController {
  constructor(private service: InstructorService) {}

  list = asyncHandler(async (_req: Request, res: Response) => {
    const data = await this.service.list();
    res.json(data);
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    const instructor = await this.service.get(req.params.id);
    if (!instructor) {
      res.status(404).json({ message: "Hoca bulunamadi" });
      return;
    }
    res.json(instructor);
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const { firstName, lastName, email, phone, departmentId } = req.body as {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      departmentId?: string;
    };

    if (!firstName || !lastName || !email || !departmentId) {
      res.status(400).json({ message: "Zorunlu alanlar eksik" });
      return;
    }

    const created = await this.service.create({
      firstName,
      lastName,
      email,
      phone,
      departmentId,
    });
    res.status(201).json(created);
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { firstName, lastName, email, phone, departmentId } = req.body as {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      departmentId?: string;
    };

    if (!firstName || !lastName || !email || !departmentId) {
      res.status(400).json({ message: "Zorunlu alanlar eksik" });
      return;
    }

    const updated = await this.service.update(req.params.id, {
      firstName,
      lastName,
      email,
      phone,
      departmentId,
    });
    if (!updated) {
      res.status(404).json({ message: "Hoca bulunamadi" });
      return;
    }
    res.json(updated);
  });

  delete = asyncHandler(async (req: Request, res: Response) => {
    const deleted = await this.service.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Hoca bulunamadi" });
      return;
    }
    res.status(204).send();
  });
}
