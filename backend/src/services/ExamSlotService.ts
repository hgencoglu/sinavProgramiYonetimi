import { ExamSlot } from "../entities/ExamSlot";
import {
  ExamSlotInput,
  IExamSlotRepository,
} from "../repositories/interfaces/IExamSlotRepository";

export class ExamSlotService {
  constructor(private repository: IExamSlotRepository) {}

  list(): Promise<ExamSlot[]> {
    return this.repository.findAll();
  }

  get(id: string): Promise<ExamSlot | null> {
    return this.repository.findById(id);
  }

  create(input: ExamSlotInput): Promise<ExamSlot> {
    return this.repository.create(input);
  }

  update(id: string, input: ExamSlotInput): Promise<ExamSlot | null> {
    return this.repository.update(id, input);
  }

  delete(id: string): Promise<boolean> {
    return this.repository.delete(id);
  }
}
