import { Exam } from "../../entities/Exam";

export interface ExamResult {
  exam: Exam;
  warning?: string;
}

export interface ExamInput {
  courseId: string;
  slotId: string;
  roomId: string;
  allocatedCount?: number;
  sessionId?: string;
}

export interface IExamRepository {
  findAll(): Promise<Exam[]>;
  findById(id: string): Promise<Exam | null>;
  create(input: ExamInput): Promise<ExamResult>;
  update(id: string, input: ExamInput): Promise<ExamResult | null>;
  delete(id: string): Promise<boolean>;
  deleteByCourseSlot(courseId: string, slotId: string): Promise<number>;
  deleteByCourseRoomSlot(courseId: string, roomId: string, slotId: string): Promise<number>;
  deleteBySession(sessionId: string): Promise<number>;
  deleteBySessionRoom(sessionId: string, roomId: string): Promise<number>;
}
