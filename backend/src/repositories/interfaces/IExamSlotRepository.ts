import { ExamSlot } from "../../entities/ExamSlot";

export interface ExamSlotInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface IExamSlotRepository {
  findAll(): Promise<ExamSlot[]>;
  findById(id: string): Promise<ExamSlot | null>;
  create(input: ExamSlotInput): Promise<ExamSlot>;
  update(id: string, input: ExamSlotInput): Promise<ExamSlot | null>;
  delete(id: string): Promise<boolean>;
}
