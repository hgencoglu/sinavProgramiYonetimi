import {
  DepartmentInput,
  IDepartmentRepository,
} from "../repositories/interfaces/IDepartmentRepository";
import { Department } from "../entities/Department";

export class DepartmentService {
  constructor(private repository: IDepartmentRepository) {}

  list(): Promise<Department[]> {
    return this.repository.findAll();
  }

  get(id: string): Promise<Department | null> {
    return this.repository.findById(id);
  }

  create(input: DepartmentInput): Promise<Department> {
    return this.repository.create(input);
  }

  update(id: string, input: DepartmentInput): Promise<Department | null> {
    return this.repository.update(id, input);
  }

  delete(id: string): Promise<boolean> {
    return this.repository.delete(id);
  }
}
