import { AppDataSource } from "../../config/database";
import { Course } from "../../entities/Course";
import { Exam } from "../../entities/Exam";
import { ExamSlot } from "../../entities/ExamSlot";
import { Room } from "../../entities/Room";
import { ExamInput, IExamRepository } from "../interfaces/IExamRepository";

export class TypeormExamRepository implements IExamRepository {
  private repository = AppDataSource.getRepository(Exam);

  private async generateSessionId(): Promise<string> {
    const result = await AppDataSource.query("SELECT gen_random_uuid() as id");
    return result[0]?.id as string;
  }

  private toMinutes(time: string): number {
    const [hour, minute] = time.split(":").map((part) => Number(part));
    return hour * 60 + (minute || 0);
  }

  private async findNextSlot(
    dayOfWeek: number,
    endTime: string
  ): Promise<ExamSlot | null> {
    return AppDataSource.getRepository(ExamSlot).findOne({
      where: { dayOfWeek, startTime: endTime },
    });
  }

  private async ensureRoomAvailable(
    slotId: string,
    roomId: string,
    ignoreExamId?: string
  ): Promise<void> {
    const qb = this.repository
      .createQueryBuilder("exam")
      .where("exam.slot_id = :slotId", { slotId })
      .andWhere("exam.room_id = :roomId", { roomId });

    if (ignoreExamId) {
      qb.andWhere("exam.id != :examId", { examId: ignoreExamId });
    }

    const occupied = await qb.getOne();
    if (occupied) {
      throw new Error("FOLLOWUP_SLOT_OCCUPIED");
    }
  }

  private async resolveBaseSlot(courseId: string, slot: ExamSlot): Promise<{
    baseSlot: ExamSlot;
    baseExamId?: string;
  }> {
    const prevSlot = await AppDataSource.getRepository(ExamSlot).findOne({
      where: { dayOfWeek: slot.dayOfWeek, endTime: slot.startTime },
    });
    if (!prevSlot) {
      return { baseSlot: slot };
    }
    const prevExam = await this.repository.findOne({
      where: { course: { id: courseId }, slot: { id: prevSlot.id } },
      relations: { course: true, slot: true },
    });
    if (!prevExam) {
      return { baseSlot: slot };
    }
    return { baseSlot: prevSlot, baseExamId: prevExam.id };
  }

  private async getAllocatedTotal(
    courseId: string,
    slotStartTime?: string,
    excludeExamId?: string
  ): Promise<number> {
    const qb = this.repository
      .createQueryBuilder("exam")
      .select("COALESCE(SUM(exam.allocated_count), 0)", "total")
      .where("exam.course_id = :courseId", { courseId });

    if (excludeExamId) {
      qb.andWhere("exam.id != :examId", { examId: excludeExamId });
    }

    if (slotStartTime) {
      qb.innerJoin("exam.slot", "slot").andWhere("slot.start_time = :startTime", {
        startTime: slotStartTime,
      });
    }

    const allocatedSum = await qb.getRawOne<{ total: string }>();
    return Number(allocatedSum?.total ?? 0);
  }

  private async hasTermSlotConflict(
    slotId: string,
    departmentIds: string[],
    term: number,
    courseId: string,
    examId?: string
  ): Promise<boolean> {
    if (departmentIds.length === 0) {
      return false;
    }
    const qb = this.repository
      .createQueryBuilder("exam")
      .innerJoin("exam.course", "course")
      .innerJoin("course_departments", "cd", "cd.course_id = course.id")
      .where("exam.slot_id = :slotId", { slotId })
      .andWhere("course.term = :term", { term })
      .andWhere("cd.department_id IN (:...departmentIds)", { departmentIds })
      .andWhere("course.id != :courseId", { courseId });

    if (examId) {
      qb.andWhere("exam.id != :examId", { examId });
    }

    const conflict = await qb.getOne();
    return Boolean(conflict);
  }

  async findAll(): Promise<Exam[]> {
    return this.repository.find({
      relations: { course: { examSetting: true, instructor: true, departments: true }, slot: true, room: true },
      order: { slot: { dayOfWeek: "ASC", startTime: "ASC" } },
    });
  }

  async findById(id: string): Promise<Exam | null> {
    return this.repository.findOne({
      where: { id },
      relations: { course: { examSetting: true, instructor: true, departments: true }, slot: true, room: true },
    });
  }

  async create(input: ExamInput): Promise<{ exam: Exam; warning?: string }> {
    const course = await AppDataSource.getRepository(Course).findOne({
      where: { id: input.courseId },
      relations: { instructor: true, departments: true, examSetting: true },
    });
    const slot = await AppDataSource.getRepository(ExamSlot).findOneBy({
      id: input.slotId,
    });
    const room = await AppDataSource.getRepository(Room).findOneBy({
      id: input.roomId,
    });

    if (!course || !slot || !room) {
      throw new Error("Gecersiz sinav bilgisi");
    }

    const existingSlot = await this.repository
      .createQueryBuilder("exam")
      .select("exam.slot_id", "slotId")
      .where("exam.course_id = :courseId", { courseId: course.id })
      .limit(1)
      .getRawOne<{ slotId: string }>();

    const existingExam = await this.repository.findOne({
      where: { course: { id: course.id }, slot: { id: input.slotId } },
      relations: { course: true, slot: true, room: true },
    });

    const slotDuration = this.toMinutes(slot.endTime) - this.toMinutes(slot.startTime);
    const durationMinutes = course.examSetting?.durationMinutes ?? slotDuration;
    const needsNextSlot = durationMinutes > slotDuration;
    const nextSlot = needsNextSlot
      ? await this.findNextSlot(slot.dayOfWeek, slot.endTime)
      : null;

    if (needsNextSlot && !nextSlot) {
      throw new Error("SLOT_DURATION_EXCEEDED");
    }

    // Derslik içinde gün ve slot kontrolü yapılmıyor - aynı derslik içinde farklı gün ve slot'lara taşıma yapılabilir

    const departmentIds = (course.departments ?? []).map((dept: { id: string }) => dept.id);
    const termSlotConflict = await this.hasTermSlotConflict(
      input.slotId,
      departmentIds,
      course.term,
      course.id
    );
    if (termSlotConflict) {
      throw new Error("TERM_SLOT_CONFLICT");
    }

    const studentCount = course.examSetting?.studentCount ?? 0;
    const allocatedCount =
      input.allocatedCount ?? (studentCount > 0 ? studentCount : 1);

    const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
    if (requiredRoomType && room.roomType !== requiredRoomType) {
      throw new Error("ROOM_TYPE_MISMATCH");
    }

    // Kapasite kontrolü kaldırıldı - otomatik yerleştirmede öğrenciler birden fazla dersliğe bölünebilir
    // if (allocatedCount > room.capacity) {
    //   throw new Error("CAPACITY_EXCEEDED");
    // }

    if (studentCount > 0) {
      const totalAllocated = await this.getAllocatedTotal(
        course.id,
        needsNextSlot ? slot.startTime : undefined
      );
      const newTotal = totalAllocated + allocatedCount;
      // Toplam öğrenci sayısını aşmamalı (eşit olabilir)
      if (newTotal > studentCount) {
        console.error("ALLOCATION_EXCEEDED kontrolü:", {
          courseId: course.id,
          studentCount,
          totalAllocated,
          allocatedCount,
          newTotal,
        });
        throw new Error("ALLOCATION_EXCEEDED");
      }
    }

    if (course.instructor) {
      const conflict = await this.repository
        .createQueryBuilder("exam")
        .innerJoin("exam.course", "course")
        .where("exam.slot_id = :slotId", { slotId: input.slotId })
        .andWhere("course.id != :courseId", { courseId: course.id })
        .andWhere("course.instructor_id = :instructorId", {
          instructorId: course.instructor.id,
        })
        .getOne();

      if (conflict) {
        throw new Error("INSTRUCTOR_CONFLICT");
      }
    }

    if (needsNextSlot && nextSlot) {
      await this.ensureRoomAvailable(nextSlot.id, room.id);
      const nextTermConflict = await this.hasTermSlotConflict(
        nextSlot.id,
        departmentIds,
        course.term,
        course.id
      );
      if (nextTermConflict) {
        throw new Error("TERM_SLOT_CONFLICT");
      }
      if (course.instructor) {
        const conflict = await this.repository
          .createQueryBuilder("exam")
          .innerJoin("exam.course", "course")
          .where("exam.slot_id = :slotId", { slotId: nextSlot.id })
          .andWhere("course.id != :courseId", { courseId: course.id })
          .andWhere("course.instructor_id = :instructorId", {
            instructorId: course.instructor.id,
          })
          .getOne();
        if (conflict) {
          throw new Error("INSTRUCTOR_CONFLICT");
        }
      }
    }

    const warning = await this.getTermDayWarning(
      course.id,
      course.term,
      departmentIds,
      slot.id
    );

    const sessionId =
      input.sessionId ?? existingExam?.sessionId ?? (await this.generateSessionId());
    const entity = this.repository.create({
      course,
      slot,
      room,
      sessionId,
      allocatedCount,
    });
    const saved = await this.repository.save(entity);

    if (needsNextSlot && nextSlot) {
      const followup = this.repository.create({
        course,
        slot: nextSlot,
        room,
        sessionId,
        allocatedCount,
      });
      await this.repository.save(followup);
    }
    return { exam: saved, warning };
  }

  async update(id: string, input: ExamInput): Promise<{ exam: Exam; warning?: string } | null> {
    const current = await this.repository.findOne({
      where: { id },
      relations: { course: { examSetting: true, instructor: true }, slot: true, room: true },
    });

    if (!current) {
      return null;
    }

    const course = await AppDataSource.getRepository(Course).findOne({
      where: { id: input.courseId },
      relations: { instructor: true, departments: true, examSetting: true },
    });
    const slot = await AppDataSource.getRepository(ExamSlot).findOneBy({
      id: input.slotId,
    });
    const room = await AppDataSource.getRepository(Room).findOneBy({
      id: input.roomId,
    });

    if (!course || !slot || !room) {
      throw new Error("Gecersiz sinav bilgisi");
    }

    const existingSlot = await this.repository
      .createQueryBuilder("exam")
      .select("exam.slot_id", "slotId")
      .where("exam.course_id = :courseId", { courseId: course.id })
      .andWhere("exam.id != :examId", { examId: id })
      .limit(1)
      .getRawOne<{ slotId: string }>();

    const { baseSlot, baseExamId } = await this.resolveBaseSlot(course.id, slot);
    const slotDuration =
      this.toMinutes(baseSlot.endTime) - this.toMinutes(baseSlot.startTime);
    const durationMinutes = course.examSetting?.durationMinutes ?? slotDuration;
    const needsNextSlot = durationMinutes > slotDuration;
    const nextSlot = needsNextSlot
      ? await this.findNextSlot(baseSlot.dayOfWeek, baseSlot.endTime)
      : null;

    if (needsNextSlot && !nextSlot) {
      throw new Error("SLOT_DURATION_EXCEEDED");
    }

    // Derslik içinde gün ve slot kontrolü yapılmıyor - aynı derslik içinde farklı gün ve slot'lara taşıma yapılabilir

    const departmentIds = (course.departments ?? []).map((dept: { id: string }) => dept.id);
    const termSlotConflict = await this.hasTermSlotConflict(
      baseSlot.id,
      departmentIds,
      course.term,
      course.id,
      id
    );
    if (termSlotConflict) {
      throw new Error("TERM_SLOT_CONFLICT");
    }
    if (nextSlot && nextSlot.id !== baseSlot.id) {
      const nextTermConflict = await this.hasTermSlotConflict(
        nextSlot.id,
        departmentIds,
        course.term,
        course.id,
        id
      );
      if (nextTermConflict) {
        throw new Error("TERM_SLOT_CONFLICT");
      }
    }

    const studentCount = course.examSetting?.studentCount ?? 0;
    const allocatedCount = input.allocatedCount ?? current.allocatedCount;

    const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
    if (requiredRoomType && room.roomType !== requiredRoomType) {
      throw new Error("ROOM_TYPE_MISMATCH");
    }

    // Kapasite kontrolü kaldırıldı - otomatik yerleştirmede öğrenciler birden fazla dersliğe bölünebilir
    // if (allocatedCount > room.capacity) {
    //   throw new Error("CAPACITY_EXCEEDED");
    // }

    if (studentCount > 0) {
      const totalAllocated = await this.getAllocatedTotal(
        course.id,
        needsNextSlot ? slot.startTime : undefined,
        id
      );
      const newTotal = totalAllocated + allocatedCount;
      // Toplam öğrenci sayısını aşmamalı (eşit olabilir)
      if (newTotal > studentCount) {
        throw new Error("ALLOCATION_EXCEEDED");
      }
    }

    if (course.instructor) {
      const conflict = await this.repository
        .createQueryBuilder("exam")
        .innerJoin("exam.course", "course")
        .where("exam.slot_id = :slotId", { slotId: baseSlot.id })
        .andWhere("course.instructor_id = :instructorId", {
          instructorId: course.instructor.id,
        })
        .andWhere("course.id != :courseId", { courseId: course.id })
        .andWhere("exam.id != :examId", { examId: id })
        .getOne();

      if (conflict) {
        throw new Error("INSTRUCTOR_CONFLICT");
      }
      if (nextSlot && nextSlot.id !== baseSlot.id) {
        const nextConflict = await this.repository
          .createQueryBuilder("exam")
          .innerJoin("exam.course", "course")
          .where("exam.slot_id = :slotId", { slotId: nextSlot.id })
          .andWhere("course.instructor_id = :instructorId", {
            instructorId: course.instructor.id,
          })
          .andWhere("course.id != :courseId", { courseId: course.id })
          .andWhere("exam.id != :examId", { examId: id })
          .getOne();
        if (nextConflict) {
          throw new Error("INSTRUCTOR_CONFLICT");
        }
      }
    }

    if (needsNextSlot && nextSlot) {
      const baseIgnoreId = baseSlot.id === slot.id ? id : baseExamId;
      await this.ensureRoomAvailable(baseSlot.id, room.id, baseIgnoreId);
      const followupExam = await this.repository.findOne({
        where: { course: { id: course.id }, slot: { id: nextSlot.id } },
        relations: { course: true, slot: true, room: true },
      });
      const followupIgnoreId = followupExam?.id;
      await this.ensureRoomAvailable(nextSlot.id, room.id, followupIgnoreId);
    } else {
      const baseIgnoreId = baseSlot.id === slot.id ? id : baseExamId;
      await this.ensureRoomAvailable(baseSlot.id, room.id, baseIgnoreId);
    }

    const warning = await this.getTermDayWarning(
      course.id,
      course.term,
      departmentIds,
      baseSlot.id,
      id
    );

    const sessionId = current.sessionId ?? (await this.generateSessionId());
    const entity = await this.repository.preload({
      id,
      course,
      slot,
      room,
      sessionId,
      allocatedCount,
    });
    const saved = await this.repository.save(entity);

    if (needsNextSlot && nextSlot) {
      const followup = await this.repository.findOne({
        where: { course: { id: course.id }, slot: { id: nextSlot.id } },
        relations: { course: true, slot: true, room: true },
      });
      if (followup) {
        followup.room = room;
        followup.allocatedCount = allocatedCount;
        followup.sessionId = sessionId;
        await this.repository.save(followup);
      } else {
        const nextEntity = this.repository.create({
          course,
          slot: nextSlot,
          room,
          sessionId,
          allocatedCount,
        });
        await this.repository.save(nextEntity);
      }
      if (baseSlot.id !== slot.id) {
        const baseExam = await this.repository.findOne({
          where: { course: { id: course.id }, slot: { id: baseSlot.id } },
          relations: { course: true, slot: true, room: true },
        });
        if (baseExam) {
          baseExam.room = room;
          baseExam.allocatedCount = allocatedCount;
          baseExam.sessionId = sessionId;
          await this.repository.save(baseExam);
        }
      }
    }
    return { exam: saved, warning };
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  async deleteByCourseSlot(courseId: string, slotId: string): Promise<number> {
    const slot = await AppDataSource.getRepository(ExamSlot).findOneBy({ id: slotId });
    const course = await AppDataSource.getRepository(Course).findOne({
      where: { id: courseId },
      relations: { examSetting: true },
    });

    const slotIds = [slotId];
    if (slot && course) {
      const { baseSlot } = await this.resolveBaseSlot(courseId, slot);
      const slotDuration = this.toMinutes(baseSlot.endTime) - this.toMinutes(baseSlot.startTime);
      const durationMinutes = course.examSetting?.durationMinutes ?? slotDuration;
      slotIds.length = 0;
      slotIds.push(baseSlot.id);
      if (durationMinutes > slotDuration) {
        const nextSlot = await this.findNextSlot(baseSlot.dayOfWeek, baseSlot.endTime);
        if (nextSlot) {
          slotIds.push(nextSlot.id);
        }
      }
    }

    const result = await this.repository
      .createQueryBuilder()
      .delete()
      .from(Exam)
      .where("course_id = :courseId", { courseId })
      .andWhere("slot_id IN (:...slotIds)", { slotIds })
      .execute();
    return result.affected ?? 0;
  }

  async deleteByCourseRoomSlot(
    courseId: string,
    roomId: string,
    slotId: string
  ): Promise<number> {
    const slot = await AppDataSource.getRepository(ExamSlot).findOneBy({ id: slotId });
    const course = await AppDataSource.getRepository(Course).findOne({
      where: { id: courseId },
      relations: { examSetting: true },
    });

    const slotIds = [slotId];
    if (slot && course) {
      const { baseSlot } = await this.resolveBaseSlot(courseId, slot);
      const slotDuration = this.toMinutes(baseSlot.endTime) - this.toMinutes(baseSlot.startTime);
      const durationMinutes = course.examSetting?.durationMinutes ?? slotDuration;
      slotIds.length = 0;
      slotIds.push(baseSlot.id);
      if (durationMinutes > slotDuration) {
        const nextSlot = await this.findNextSlot(baseSlot.dayOfWeek, baseSlot.endTime);
        if (nextSlot) {
          slotIds.push(nextSlot.id);
        }
      }
    }

    const result = await this.repository
      .createQueryBuilder()
      .delete()
      .from(Exam)
      .where("course_id = :courseId", { courseId })
      .andWhere("room_id = :roomId", { roomId })
      .andWhere("slot_id IN (:...slotIds)", { slotIds })
      .execute();
    return result.affected ?? 0;
  }

  async deleteBySession(sessionId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder()
      .delete()
      .from(Exam)
      .where("session_id = :sessionId", { sessionId })
      .execute();
    return result.affected ?? 0;
  }

  async deleteBySessionRoom(sessionId: string, roomId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder()
      .delete()
      .from(Exam)
      .where("session_id = :sessionId", { sessionId })
      .andWhere("room_id = :roomId", { roomId })
      .execute();
    return result.affected ?? 0;
  }

  private async getTermDayWarning(
    courseId: string,
    term: number,
    departmentIds: string[],
    slotId: string,
    examId?: string
  ): Promise<string | undefined> {
    if (departmentIds.length === 0) {
      return undefined;
    }
    const qb = this.repository
      .createQueryBuilder("exam")
      .innerJoin("exam.course", "course")
      .innerJoin("course_departments", "cd", "cd.course_id = course.id")
      .innerJoin("exam.slot", "slot")
      .where("course.term = :term", { term })
      .andWhere("cd.department_id IN (:...departmentIds)", { departmentIds })
      .andWhere("course.id != :courseId", { courseId })
      .andWhere("slot.id != :slotId", { slotId });

    if (examId) {
      qb.andWhere("exam.id != :examId", { examId });
    }

    const candidate = await qb
      .andWhere("slot.day_of_week = (SELECT day_of_week FROM exam_slots WHERE id = :slotId)", {
        slotId,
      })
      .getOne();

    if (candidate) {
      return "Ayni bolum ve donemde ayni gun baska sinav var";
    }

    return undefined;
  }
}
