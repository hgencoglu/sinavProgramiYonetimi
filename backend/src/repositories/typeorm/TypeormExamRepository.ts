import { AppDataSource } from "../../config/database";
import { Course } from "../../entities/Course";
import { Exam } from "../../entities/Exam";
import { ExamSlot } from "../../entities/ExamSlot";
import { Room } from "../../entities/Room";
import { ExamInput, IExamRepository } from "../interfaces/IExamRepository";

export class TypeormExamRepository implements IExamRepository {
  private repository = AppDataSource.getRepository(Exam);

  async findAll(): Promise<Exam[]> {
    return this.repository.find({
      relations: { course: { examSetting: true }, slot: true, room: true },
      order: { slot: { dayOfWeek: "ASC", startTime: "ASC" } },
    });
  }

  async findById(id: string): Promise<Exam | null> {
    return this.repository.findOne({
      where: { id },
      relations: { course: { examSetting: true }, slot: true, room: true },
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

    if (existingSlot && existingSlot.slotId !== input.slotId) {
      throw new Error("COURSE_SLOT_CONFLICT");
    }

    const departmentIds = (course.departments ?? []).map((dept) => dept.id);
    const termSlotConflict = departmentIds.length
      ? await this.repository
          .createQueryBuilder("exam")
          .innerJoin("exam.course", "course")
          .innerJoin("course_departments", "cd", "cd.course_id = course.id")
          .where("exam.slot_id = :slotId", { slotId: input.slotId })
          .andWhere("course.term = :term", { term: course.term })
          .andWhere("cd.department_id IN (:...departmentIds)", { departmentIds })
          .andWhere("course.id != :courseId", { courseId: course.id })
          .getOne()
      : null;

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

    if (allocatedCount > room.capacity) {
      throw new Error("CAPACITY_EXCEEDED");
    }

    if (studentCount > 0) {
      const allocatedSum = await this.repository
        .createQueryBuilder("exam")
        .select("COALESCE(SUM(exam.allocated_count), 0)", "total")
        .where("exam.course_id = :courseId", { courseId: course.id })
        .getRawOne<{ total: string }>();
      const totalAllocated = Number(allocatedSum?.total ?? 0);
      if (totalAllocated + allocatedCount > studentCount) {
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

    const warning = await this.getTermDayWarning(
      course.id,
      course.term,
      departmentIds,
      slot.id
    );

    const entity = this.repository.create({
      course,
      slot,
      room,
      allocatedCount,
    });
    const saved = await this.repository.save(entity);
    return { exam: saved, warning };
  }

  async update(id: string, input: ExamInput): Promise<{ exam: Exam; warning?: string } | null> {
    const current = await this.repository.findOne({
      where: { id },
      relations: { course: { examSetting: true }, slot: true, room: true },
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

    if (existingSlot && existingSlot.slotId !== input.slotId) {
      throw new Error("COURSE_SLOT_CONFLICT");
    }

    const departmentIds = (course.departments ?? []).map((dept) => dept.id);
    const termSlotConflict = departmentIds.length
      ? await this.repository
          .createQueryBuilder("exam")
          .innerJoin("exam.course", "course")
          .innerJoin("course_departments", "cd", "cd.course_id = course.id")
          .where("exam.slot_id = :slotId", { slotId: input.slotId })
          .andWhere("course.term = :term", { term: course.term })
          .andWhere("cd.department_id IN (:...departmentIds)", { departmentIds })
          .andWhere("course.id != :courseId", { courseId: course.id })
          .andWhere("exam.id != :examId", { examId: id })
          .getOne()
      : null;

    if (termSlotConflict) {
      throw new Error("TERM_SLOT_CONFLICT");
    }

    const studentCount = course.examSetting?.studentCount ?? 0;
    const allocatedCount = input.allocatedCount ?? current.allocatedCount;

    const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
    if (requiredRoomType && room.roomType !== requiredRoomType) {
      throw new Error("ROOM_TYPE_MISMATCH");
    }

    if (allocatedCount > room.capacity) {
      throw new Error("CAPACITY_EXCEEDED");
    }

    if (studentCount > 0) {
      const allocatedSum = await this.repository
        .createQueryBuilder("exam")
        .select("COALESCE(SUM(exam.allocated_count), 0)", "total")
        .where("exam.course_id = :courseId", { courseId: course.id })
        .andWhere("exam.id != :examId", { examId: id })
        .getRawOne<{ total: string }>();
      const totalAllocated = Number(allocatedSum?.total ?? 0);
      if (totalAllocated + allocatedCount > studentCount) {
        throw new Error("ALLOCATION_EXCEEDED");
      }
    }

    if (course.instructor) {
      const conflict = await this.repository
        .createQueryBuilder("exam")
        .innerJoin("exam.course", "course")
        .where("exam.slot_id = :slotId", { slotId: input.slotId })
        .andWhere("course.instructor_id = :instructorId", {
          instructorId: course.instructor.id,
        })
        .andWhere("course.id != :courseId", { courseId: course.id })
        .andWhere("exam.id != :examId", { examId: id })
        .getOne();

      if (conflict) {
        throw new Error("INSTRUCTOR_CONFLICT");
      }
    }

    const warning = await this.getTermDayWarning(
      course.id,
      course.term,
      departmentIds,
      slot.id,
      id
    );

    const entity = await this.repository.preload({
      id,
      course,
      slot,
      room,
      allocatedCount,
    });
    const saved = await this.repository.save(entity);
    return { exam: saved, warning };
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  async deleteByCourseSlot(courseId: string, slotId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder()
      .delete()
      .from(Exam)
      .where("course_id = :courseId", { courseId })
      .andWhere("slot_id = :slotId", { slotId })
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
