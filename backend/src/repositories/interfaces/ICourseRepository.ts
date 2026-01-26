import { Course } from "../../entities/Course";

export interface CourseInput {
  code: string;
  name: string;
  term: number;
  departmentId: string;
  instructorId?: string | null;
  studentCount?: number | null;
}

export interface ICourseRepository {
  findAll(): Promise<Course[]>;
  findById(id: string): Promise<Course | null>;
  create(input: CourseInput): Promise<Course>;
  update(id: string, input: CourseInput): Promise<Course | null>;
  delete(id: string): Promise<boolean>;
}
