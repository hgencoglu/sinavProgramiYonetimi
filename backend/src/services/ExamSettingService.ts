import { ExamSetting } from "../entities/ExamSetting";
import {
  ExamSettingInput,
  IExamSettingRepository,
} from "../repositories/interfaces/IExamSettingRepository";

export class ExamSettingService {
  constructor(private repository: IExamSettingRepository) {}

  list(): Promise<ExamSetting[]> {
    return this.repository.findAll();
  }

  getByCourse(courseId: string): Promise<ExamSetting | null> {
    return this.repository.findByCourseId(courseId);
  }

  upsert(input: ExamSettingInput): Promise<ExamSetting> {
    return this.repository.upsert(input);
  }
}
