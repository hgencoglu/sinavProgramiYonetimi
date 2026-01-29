import { Column, Entity, ManyToMany, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { Course } from "./Course";
import { Instructor } from "./Instructor";

@Entity({ name: "departments" })
export class Department {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 150, unique: true })
  name!: string;

  @Column({ type: "varchar", length: 20, name: "short_name", nullable: true })
  shortName?: string | null;

  @ManyToMany(() => Course, (course) => course.departments)
  multiCourses?: Course[];

  @OneToMany(() => Instructor, (instructor) => instructor.department)
  instructors!: Instructor[];
}
