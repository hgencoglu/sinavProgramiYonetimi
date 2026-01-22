import { AppDataSource } from "../../config/database";
import { Department } from "../../entities/Department";
import { Instructor } from "../../entities/Instructor";
import {
  IInstructorRepository,
  InstructorInput,
} from "../interfaces/IInstructorRepository";

export class TypeormInstructorRepository implements IInstructorRepository {
  private repository = AppDataSource.getRepository(Instructor);

  async findAll(): Promise<Instructor[]> {
    return this.repository.find({
      relations: { department: true },
      order: { lastName: "ASC" },
    });
  }

  async findById(id: string): Promise<Instructor | null> {
    return this.repository.findOne({
      where: { id },
      relations: { department: true },
    });
  }

  async create(input: InstructorInput): Promise<Instructor> {
    const department = await AppDataSource.getRepository(Department).findOneBy({
      id: input.departmentId,
    });

    if (!department) {
      throw new Error("Bolum bulunamadi");
    }

    const entity = this.repository.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone ?? null,
      department,
    });
    return this.repository.save(entity);
  }

  async update(id: string, input: InstructorInput): Promise<Instructor | null> {
    const department = await AppDataSource.getRepository(Department).findOneBy({
      id: input.departmentId,
    });

    if (!department) {
      throw new Error("Bolum bulunamadi");
    }

    const entity = await this.repository.preload({
      id,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone ?? null,
      department,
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
