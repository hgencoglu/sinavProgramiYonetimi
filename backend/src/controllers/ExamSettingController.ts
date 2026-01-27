import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ExamSettingService } from "../services/ExamSettingService";

export class ExamSettingController {
  constructor(private service: ExamSettingService) {}

  list = asyncHandler(async (_req: Request, res: Response) => {
    const settings = await this.service.list();
    const payload = settings.map((setting) => ({
      id: setting.id,
      courseId: setting.course.id,
      course: setting.course,
      durationMinutes: setting.durationMinutes,
      requiredRoomType: setting.requiredRoomType,
      studentCount: setting.studentCount,
    }));
    res.json(payload);
  });

  upsert = asyncHandler(async (req: Request, res: Response) => {
    const { courseId, durationMinutes, requiredRoomType, studentCount } =
      req.body as {
        courseId?: string;
        durationMinutes?: number;
        requiredRoomType?: string | null;
        studentCount?: number;
      };

    if (!courseId || !durationMinutes || studentCount === undefined) {
      res.status(400).json({ message: "Eksik alanlar" });
      return;
    }

    const saved = await this.service.upsert({
      courseId,
      durationMinutes,
      requiredRoomType: requiredRoomType ?? null,
      studentCount,
    });
    res.json({
      id: saved.id,
      courseId: saved.course.id,
      course: saved.course,
      durationMinutes: saved.durationMinutes,
      requiredRoomType: saved.requiredRoomType,
      studentCount: saved.studentCount,
    });
  });
}
