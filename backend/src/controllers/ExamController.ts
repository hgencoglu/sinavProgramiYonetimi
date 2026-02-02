import { Request, Response } from "express";
import { ExamService } from "../services/ExamService";
import { asyncHandler } from "../utils/asyncHandler";

export class ExamController {
  constructor(private service: ExamService) {}

  list = asyncHandler(async (_req: Request, res: Response) => {
    const data = await this.service.list();
    res.json(data);
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    const exam = await this.service.get(req.params.id);
    if (!exam) {
      res.status(404).json({ message: "Sinav bulunamadi" });
      return;
    }
    res.json(exam);
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const { courseId, slotId, roomId, allocatedCount, sessionId } = req.body as {
      courseId?: string;
      slotId?: string;
      roomId?: string;
      allocatedCount?: number;
      sessionId?: string;
    };

    if (!courseId || !slotId || !roomId) {
      res.status(400).json({ message: "Zorunlu alanlar eksik" });
      return;
    }

    try {
      const result = await this.service.create({
        courseId,
        slotId,
        roomId,
        allocatedCount,
        sessionId,
      });
      res.status(201).json(result);
    } catch (err) {
      const errorMessage = (err as Error).message;
      if (errorMessage === "INSTRUCTOR_CONFLICT") {
        res.status(400).json({
          message: "Ayni hoca ayni tarih ve saatte sinava atanamaz",
        });
        return;
      }
      if (errorMessage === "TERM_SLOT_CONFLICT") {
        res.status(400).json({
          message: "Ayni bolum ve donemde ayni saat icin baska sinav var",
        });
        return;
      }
      // CAPACITY_EXCEEDED kontrolü kaldırıldı
      // if (errorMessage === "CAPACITY_EXCEEDED") {
      //   res.status(400).json({
      //     message: "Derslik kapasitesi dersi alan ogrenci sayisindan kucuk",
      //   });
      //   return;
      // }
      if (errorMessage === "COURSE_SLOT_CONFLICT") {
        res.status(400).json({
          message: "Ders farkli bir zaman dilimine atanmis",
        });
        return;
      }
      if (errorMessage === "ALLOCATION_EXCEEDED") {
        res.status(400).json({
          message: "Ogrenci sayisi bu kadar paylastirilamaz",
        });
        return;
      }
      if (errorMessage === "FOLLOWUP_SLOT_OCCUPIED") {
        res.status(400).json({
          message: "Sonraki zaman dilimi dolu, sinav bu saate uygun degil",
        });
        return;
      }
      if (errorMessage === "SLOT_DURATION_EXCEEDED") {
        res.status(400).json({
          message: "Sinav suresi bu zaman dilimine sigmiyor",
        });
        return;
      }
      if (errorMessage === "ROOM_TYPE_MISMATCH") {
        res.status(400).json({
          message: "Bu ders icin gerekli derslik turu uygun degil",
        });
        return;
      }
      throw err;
    }
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { courseId, slotId, roomId, allocatedCount } = req.body as {
      courseId?: string;
      slotId?: string;
      roomId?: string;
      allocatedCount?: number;
    };

    if (!courseId || !slotId || !roomId) {
      res.status(400).json({ message: "Zorunlu alanlar eksik" });
      return;
    }

    try {
      const updated = await this.service.update(req.params.id, {
        courseId,
        slotId,
        roomId,
        allocatedCount,
      });
      if (!updated) {
        res.status(404).json({ message: "Sinav bulunamadi" });
        return;
      }
      res.json(updated);
    } catch (err) {
      const errorMessage = (err as Error).message;
      if (errorMessage === "INSTRUCTOR_CONFLICT") {
        res.status(400).json({
          message: "Ayni hoca ayni tarih ve saatte sinava atanamaz",
        });
        return;
      }
      if (errorMessage === "TERM_SLOT_CONFLICT") {
        res.status(400).json({
          message: "Ayni bolum ve donemde ayni saat icin baska sinav var",
        });
        return;
      }
      // CAPACITY_EXCEEDED kontrolü kaldırıldı
      // if (errorMessage === "CAPACITY_EXCEEDED") {
      //   res.status(400).json({
      //     message: "Derslik kapasitesi dersi alan ogrenci sayisindan kucuk",
      //   });
      //   return;
      // }
      if (errorMessage === "COURSE_SLOT_CONFLICT") {
        res.status(400).json({
          message: "Ders farkli bir zaman dilimine atanmis",
        });
        return;
      }
      if (errorMessage === "ALLOCATION_EXCEEDED") {
        res.status(400).json({
          message: "Ogrenci sayisi bu kadar paylastirilamaz",
        });
        return;
      }
      if (errorMessage === "FOLLOWUP_SLOT_OCCUPIED") {
        res.status(400).json({
          message: "Sonraki zaman dilimi dolu, sinav bu saate uygun degil",
        });
        return;
      }
      if (errorMessage === "SLOT_DURATION_EXCEEDED") {
        res.status(400).json({
          message: "Sinav suresi bu zaman dilimine sigmiyor",
        });
        return;
      }
      if (errorMessage === "ROOM_TYPE_MISMATCH") {
        res.status(400).json({
          message: "Bu ders icin gerekli derslik turu uygun degil",
        });
        return;
      }
      throw err;
    }
  });

  delete = asyncHandler(async (req: Request, res: Response) => {
    const exam = await this.service.get(req.params.id);
    if (!exam) {
      res.status(404).json({ message: "Sinav bulunamadi" });
      return;
    }
    const scope = (req.query.scope as string | undefined) ?? "group";
    if (exam.sessionId) {
      if (scope === "room") {
        await this.service.deleteBySessionRoom(exam.sessionId, exam.room.id);
      } else {
        await this.service.deleteBySession(exam.sessionId);
      }
    } else if (scope === "room") {
      await this.service.deleteByCourseRoomSlot(exam.course.id, exam.room.id, exam.slot.id);
    } else {
      await this.service.deleteByCourseSlot(exam.course.id, exam.slot.id);
    }
    res.status(204).send();
  });
}
