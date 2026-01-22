import { Course } from "../entities/Course";
import { CourseInput, ICourseRepository } from "../repositories/interfaces/ICourseRepository";

export class CourseService {
  constructor(private repository: ICourseRepository) {}

  list(): Promise<Course[]> {
    return this.repository.findAll();
  }

  get(id: string): Promise<Course | null> {
    return this.repository.findById(id);
  }

  create(input: CourseInput): Promise<Course> {
    return this.repository.create(input);
  }

  update(id: string, input: CourseInput): Promise<Course | null> {
    return this.repository.update(id, input);
  }

  delete(id: string): Promise<boolean> {
    return this.repository.delete(id);
  }
}
