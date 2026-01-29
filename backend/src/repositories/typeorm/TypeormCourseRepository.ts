import { AppDataSource } from "../../config/database";
import { Course } from "../../entities/Course";
import { Department } from "../../entities/Department";
import { Instructor } from "../../entities/Instructor";
import { CourseInput, ICourseRepository } from "../interfaces/ICourseRepository";
import { In } from "typeorm";

export class TypeormCourseRepository implements ICourseRepository {
  private repository = AppDataSource.getRepository(Course);

  async findAll(): Promise<Course[]> {
    return this.repository.find({
      relations: { instructor: true, departments: true, examSetting: true },
      order: { departmentShortCode: "ASC", courseCode: "ASC" },
    });
  }

  async findById(id: string): Promise<Course | null> {
    return this.repository.findOne({
      where: { id },
      relations: { instructor: true, departments: true, examSetting: true },
    });
  }

  async create(input: CourseInput): Promise<Course> {
    const departmentIds =
      input.departmentIds && input.departmentIds.length > 0
        ? Array.from(new Set(input.departmentIds))
        : [];

    if (departmentIds.length === 0) {
      throw new Error("Bolum secimi gerekli");
    }

    const departments = await AppDataSource.getRepository(Department).findBy({
      id: In(departmentIds),
    });

    if (departments.length !== departmentIds.length) {
      throw new Error("Bolum bulunamadi");
    }

    const instructor = input.instructorId
      ? await AppDataSource.getRepository(Instructor).findOneBy({
          id: input.instructorId,
        })
      : null;

    const entity = this.repository.create({
      departmentShortCode: input.departmentShortCode,
      courseCode: input.courseCode,
      name: input.name,
      term: input.term,
      departments,
      instructor,
    });
    return this.repository.save(entity);
  }

  async update(id: string, input: CourseInput): Promise<Course | null> {
    const departmentIds =
      input.departmentIds && input.departmentIds.length > 0
        ? Array.from(new Set(input.departmentIds))
        : [];

    if (departmentIds.length === 0) {
      throw new Error("Bolum secimi gerekli");
    }

    const departments = await AppDataSource.getRepository(Department).findBy({
      id: In(departmentIds),
    });

    if (departments.length !== departmentIds.length) {
      throw new Error("Bolum bulunamadi");
    }

    const instructor = input.instructorId
      ? await AppDataSource.getRepository(Instructor).findOneBy({
          id: input.instructorId,
        })
      : null;

    const entity = await this.repository.preload({
      id,
      departmentShortCode: input.departmentShortCode,
      courseCode: input.courseCode,
      name: input.name,
      term: input.term,
      departments,
      instructor,
    });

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
