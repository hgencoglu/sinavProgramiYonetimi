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
      relations: { department: true, instructor: true, departments: true, examSetting: true },
      order: { code: "ASC" },
    });
  }

  async findById(id: string): Promise<Course | null> {
    return this.repository.findOne({
      where: { id },
      relations: { department: true, instructor: true, departments: true, examSetting: true },
    });
  }

  async create(input: CourseInput): Promise<Course> {
    const department = await AppDataSource.getRepository(Department).findOneBy({
      id: input.departmentId,
    });

    if (!department) {
      throw new Error("Bolum bulunamadi");
    }

    const departmentIds =
      input.departmentIds && input.departmentIds.length > 0
        ? Array.from(new Set([input.departmentId, ...input.departmentIds]))
        : [input.departmentId];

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
      code: input.code,
      name: input.name,
      term: input.term,
      department,
      departments,
      instructor,
    });
    return this.repository.save(entity);
  }

  async update(id: string, input: CourseInput): Promise<Course | null> {
    const department = await AppDataSource.getRepository(Department).findOneBy({
      id: input.departmentId,
    });

    if (!department) {
      throw new Error("Bolum bulunamadi");
    }

    const departmentIds =
      input.departmentIds && input.departmentIds.length > 0
        ? Array.from(new Set([input.departmentId, ...input.departmentIds]))
        : [input.departmentId];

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
      code: input.code,
      name: input.name,
      term: input.term,
      department,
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
