import { AppDataSource } from "../../config/database";
import { Course } from "../../entities/Course";
import { ExamSetting } from "../../entities/ExamSetting";
import {
  ExamSettingInput,
  IExamSettingRepository,
} from "../interfaces/IExamSettingRepository";

export class TypeormExamSettingRepository implements IExamSettingRepository {
  private repository = AppDataSource.getRepository(ExamSetting);

  findAll(): Promise<ExamSetting[]> {
    return this.repository.find({
      relations: { course: true },
      order: { course: { departmentShortCode: "ASC", courseCode: "ASC" } },
    });
  }

  findByCourseId(courseId: string): Promise<ExamSetting | null> {
    return this.repository.findOne({
      where: { course: { id: courseId } },
      relations: { course: true },
    });
  }

  async upsert(input: ExamSettingInput): Promise<ExamSetting> {
    const course = await AppDataSource.getRepository(Course).findOneBy({
      id: input.courseId,
    });
    if (!course) {
      throw new Error("Gecersiz ders bilgisi");
    }

    const existing = await this.repository.findOne({
      where: { course: { id: course.id } },
      relations: { course: true },
    });

    const entity = this.repository.create({
      id: existing?.id,
      course,
      durationMinutes: input.durationMinutes,
      requiredRoomType: input.requiredRoomType ?? null,
      studentCount: input.studentCount,
    });
    await this.repository.save(entity);
    return this.repository.findOneOrFail({
      where: { course: { id: course.id } },
      relations: { course: true },
    });
  }
}
