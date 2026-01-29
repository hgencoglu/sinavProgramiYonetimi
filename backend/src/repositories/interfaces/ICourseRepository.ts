import { Course } from "../../entities/Course";

export interface CourseInput {
  departmentShortCode: string;
  courseCode: string;
  name: string;
  term: number;
  departmentIds?: string[];
  instructorId?: string | null;
}

export interface ICourseRepository {
  findAll(): Promise<Course[]>;
  findById(id: string): Promise<Course | null>;
  create(input: CourseInput): Promise<Course>;
  update(id: string, input: CourseInput): Promise<Course | null>;
  delete(id: string): Promise<boolean>;
}
