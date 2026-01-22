import { AppDataSource } from "../../config/database";
import { Department } from "../../entities/Department";
import {
  DepartmentInput,
  IDepartmentRepository,
} from "../interfaces/IDepartmentRepository";

export class TypeormDepartmentRepository implements IDepartmentRepository {
  private repository = AppDataSource.getRepository(Department);

  async findAll(): Promise<Department[]> {
    return this.repository.find({ order: { name: "ASC" } });
  }

  async findById(id: string): Promise<Department | null> {
    return this.repository.findOne({ where: { id } });
  }

  async create(input: DepartmentInput): Promise<Department> {
    const entity = this.repository.create(input);
    return this.repository.save(entity);
  }

  async update(id: string, input: DepartmentInput): Promise<Department | null> {
    const entity = await this.repository.preload({ id, ...input });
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
