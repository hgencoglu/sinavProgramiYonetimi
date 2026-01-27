import { ExamSetting } from "../../entities/ExamSetting";

export interface ExamSettingInput {
  courseId: string;
  durationMinutes: number;
  requiredRoomType?: string | null;
  studentCount: number;
}

export interface IExamSettingRepository {
  findAll(): Promise<ExamSetting[]>;
  findByCourseId(courseId: string): Promise<ExamSetting | null>;
  upsert(input: ExamSettingInput): Promise<ExamSetting>;
}
