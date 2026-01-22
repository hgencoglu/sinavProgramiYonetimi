import { Request, Response } from "express";
import { DepartmentService } from "../services/DepartmentService";
import { asyncHandler } from "../utils/asyncHandler";

export class DepartmentController {
  constructor(private service: DepartmentService) {}

  list = asyncHandler(async (_req: Request, res: Response) => {
    const data = await this.service.list();
    res.json(data);
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    const department = await this.service.get(req.params.id);
    if (!department) {
      res.status(404).json({ message: "Bolum bulunamadi" });
      return;
    }
    res.json(department);
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const { name } = req.body as { name?: string };
    if (!name) {
      res.status(400).json({ message: "Bolum adi zorunlu" });
      return;
    }
    const created = await this.service.create({ name });
    res.status(201).json(created);
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { name } = req.body as { name?: string };
    if (!name) {
      res.status(400).json({ message: "Bolum adi zorunlu" });
      return;
    }
    const updated = await this.service.update(req.params.id, { name });
    if (!updated) {
      res.status(404).json({ message: "Bolum bulunamadi" });
      return;
    }
    res.json(updated);
  });

  delete = asyncHandler(async (req: Request, res: Response) => {
    const deleted = await this.service.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Bolum bulunamadi" });
      return;
    }
    res.status(204).send();
  });
}
