import { Instructor } from "../../entities/Instructor";

export interface InstructorInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  departmentId: string;
}

export interface IInstructorRepository {
  findAll(): Promise<Instructor[]>;
  findById(id: string): Promise<Instructor | null>;
  create(input: InstructorInput): Promise<Instructor>;
  update(id: string, input: InstructorInput): Promise<Instructor | null>;
  delete(id: string): Promise<boolean>;
}
