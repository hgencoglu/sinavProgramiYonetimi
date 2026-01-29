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
    const { departmentShortCode, courseCode, name, term, departmentIds, instructorId } = req.body as {
      departmentShortCode?: string;
      courseCode?: string;
      name?: string;
      term?: number;
      departmentIds?: string[];
      instructorId?: string | null;
    };

    if (!departmentShortCode || !courseCode || !name || typeof term !== "number") {
      res.status(400).json({ message: "Zorunlu alanlar eksik" });
      return;
    }

    if (!departmentIds || departmentIds.length === 0) {
      res.status(400).json({ message: "Bolum secimi gerekli" });
      return;
    }

    const created = await this.service.create({
      departmentShortCode,
      courseCode,
      name,
      term,
      departmentIds,
      instructorId: instructorId ?? null,
    });
    res.status(201).json(created);
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { departmentShortCode, courseCode, name, term, departmentIds, instructorId } = req.body as {
      departmentShortCode?: string;
      courseCode?: string;
      name?: string;
      term?: number;
      departmentIds?: string[];
      instructorId?: string | null;
    };

    if (!departmentShortCode || !courseCode || !name || typeof term !== "number") {
      res.status(400).json({ message: "Zorunlu alanlar eksik" });
      return;
    }

    if (!departmentIds || departmentIds.length === 0) {
      res.status(400).json({ message: "Bolum secimi gerekli" });
      return;
    }

    const updated = await this.service.update(req.params.id, {
      departmentShortCode,
      courseCode,
      name,
      term,
      departmentIds,
      instructorId: instructorId ?? null,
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
