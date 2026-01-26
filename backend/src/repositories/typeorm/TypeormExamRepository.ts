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
      relations: { course: true, slot: true, room: true },
      order: { slot: { dayOfWeek: "ASC", startTime: "ASC" } },
    });
  }

  async findById(id: string): Promise<Exam | null> {
    return this.repository.findOne({
      where: { id },
      relations: { course: true, slot: true, room: true },
    });
  }

  async create(input: ExamInput): Promise<Exam> {
    const course = await AppDataSource.getRepository(Course).findOne({
      where: { id: input.courseId },
      relations: { instructor: true },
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

    // Derslik kontenjanı kontrolü
    const studentCount = course.studentCount ?? 0;
    if (studentCount > room.capacity) {
      throw new Error("CAPACITY_EXCEEDED");
    }

    if (course.instructor) {
      const conflict = await this.repository
        .createQueryBuilder("exam")
        .innerJoin("exam.course", "course")
        .where("exam.slot_id = :slotId", { slotId: input.slotId })
        .andWhere("course.instructor_id = :instructorId", {
          instructorId: course.instructor.id,
        })
        .getOne();

      if (conflict) {
        throw new Error("INSTRUCTOR_CONFLICT");
      }
    }

    const entity = this.repository.create({ course, slot, room });
    return this.repository.save(entity);
  }

  async update(id: string, input: ExamInput): Promise<Exam | null> {
    const course = await AppDataSource.getRepository(Course).findOne({
      where: { id: input.courseId },
      relations: { instructor: true },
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

    // Derslik kontenjanı kontrolü
    const studentCount = course.studentCount ?? 0;
    if (studentCount > room.capacity) {
      throw new Error("CAPACITY_EXCEEDED");
    }

    if (course.instructor) {
      const conflict = await this.repository
        .createQueryBuilder("exam")
        .innerJoin("exam.course", "course")
        .where("exam.slot_id = :slotId", { slotId: input.slotId })
        .andWhere("course.instructor_id = :instructorId", {
          instructorId: course.instructor.id,
        })
        .andWhere("exam.id != :examId", { examId: id })
        .getOne();

      if (conflict) {
        throw new Error("INSTRUCTOR_CONFLICT");
      }
    }

    const entity = await this.repository.preload({ id, course, slot, room });
    if (!entity) {
      return null;
    }
    return this.repository.save(entity);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }
}
