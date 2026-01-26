import { Request, Response } from "express";
import { CourseService } from "../services/CourseService";
import { asyncHandler } from "../utils/asyncHandler";

export class CourseController {
  constructor(private service: CourseService) {}

  list = asyncHandler(async (_req: Request, res: Response) => {
    const data = await this.service.list();
    res.json(data);
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    const course = await this.service.get(req.params.id);
    if (!course) {
      res.status(404).json({ message: "Ders bulunamadi" });
      return;
    }
    res.json(course);
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const { code, name, term, departmentId, instructorId, studentCount } = req.body as {
      code?: string;
      name?: string;
      term?: number;
      departmentId?: string;
      instructorId?: string | null;
      studentCount?: number | null;
    };

    if (!code || !name || !departmentId || typeof term !== "number") {
      res.status(400).json({ message: "Zorunlu alanlar eksik" });
      return;
    }

    const created = await this.service.create({
      code,
      name,
      term,
      departmentId,
      instructorId: instructorId ?? null,
      studentCount: studentCount ?? null,
    });
    res.status(201).json(created);
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { code, name, term, departmentId, instructorId, studentCount } = req.body as {
      code?: string;
      name?: string;
      term?: number;
      departmentId?: string;
      instructorId?: string | null;
      studentCount?: number | null;
    };

    if (!code || !name || !departmentId || typeof term !== "number") {
      res.status(400).json({ message: "Zorunlu alanlar eksik" });
      return;
    }

    const updated = await this.service.update(req.params.id, {
      code,
      name,
      term,
      departmentId,
      instructorId: instructorId ?? null,
      studentCount: studentCount ?? null,
    });
    if (!updated) {
      res.status(404).json({ message: "Ders bulunamadi" });
      return;
    }
    res.json(updated);
  });

  delete = asyncHandler(async (req: Request, res: Response) => {
    const deleted = await this.service.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Ders bulunamadi" });
      return;
    }
    res.status(204).send();
  });
}
