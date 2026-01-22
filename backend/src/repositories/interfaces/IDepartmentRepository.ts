import { Department } from "../../entities/Department";

export interface DepartmentInput {
  name: string;
}

export interface IDepartmentRepository {
  findAll(): Promise<Department[]>;
  findById(id: string): Promise<Department | null>;
  create(input: DepartmentInput): Promise<Department>;
  update(id: string, input: DepartmentInput): Promise<Department | null>;
  delete(id: string): Promise<boolean>;
}
