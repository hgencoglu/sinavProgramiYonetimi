import { Exam } from "../entities/Exam";
import {
  ExamInput,
  ExamResult,
  IExamRepository,
} from "../repositories/interfaces/IExamRepository";

export class ExamService {
  constructor(private repository: IExamRepository) {}

  list(): Promise<Exam[]> {
    return this.repository.findAll();
  }

  get(id: string): Promise<Exam | null> {
    return this.repository.findById(id);
  }

  create(input: ExamInput): Promise<ExamResult> {
    return this.repository.create(input);
  }

  update(id: string, input: ExamInput): Promise<ExamResult | null> {
    return this.repository.update(id, input);
  }

  delete(id: string): Promise<boolean> {
    return this.repository.delete(id);
  }

  deleteByCourseSlot(courseId: string, slotId: string): Promise<number> {
    return this.repository.deleteByCourseSlot(courseId, slotId);
  }

  deleteByCourseRoomSlot(courseId: string, roomId: string, slotId: string): Promise<number> {
    return this.repository.deleteByCourseRoomSlot(courseId, roomId, slotId);
  }

  deleteBySession(sessionId: string): Promise<number> {
    return this.repository.deleteBySession(sessionId);
  }

  deleteBySessionRoom(sessionId: string, roomId: string): Promise<number> {
    return this.repository.deleteBySessionRoom(sessionId, roomId);
  }
}
