import {
  IInstructorRepository,
  InstructorInput,
} from "../repositories/interfaces/IInstructorRepository";
import { Instructor } from "../entities/Instructor";

export class InstructorService {
  constructor(private repository: IInstructorRepository) {}

  list(): Promise<Instructor[]> {
    return this.repository.findAll();
  }

  get(id: string): Promise<Instructor | null> {
    return this.repository.findById(id);
  }

  create(input: InstructorInput): Promise<Instructor> {
    return this.repository.create(input);
  }

  update(id: string, input: InstructorInput): Promise<Instructor | null> {
    return this.repository.update(id, input);
  }

  delete(id: string): Promise<boolean> {
    return this.repository.delete(id);
  }
}
