import { Exam } from "../../entities/Exam";

export interface ExamInput {
  courseId: string;
  slotId: string;
  roomId: string;
  allocatedCount?: number;
}

export interface IExamRepository {
  findAll(): Promise<Exam[]>;
  findById(id: string): Promise<Exam | null>;
  create(input: ExamInput): Promise<Exam>;
  update(id: string, input: ExamInput): Promise<Exam | null>;
  delete(id: string): Promise<boolean>;
  deleteByCourseSlot(courseId: string, slotId: string): Promise<number>;
}
