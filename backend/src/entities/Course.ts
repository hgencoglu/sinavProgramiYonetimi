import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Department } from "./Department";
import { Instructor } from "./Instructor";
import { Exam } from "./Exam";

@Entity({ name: "courses" })
export class Course {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 50, unique: true })
  code!: string;

  @Column({ type: "varchar", length: 200 })
  name!: string;

  @Column({ type: "int" })
  term!: number;

  @Column({ type: "int", name: "student_count", nullable: true, default: 0 })
  studentCount?: number;

  @ManyToOne(() => Department, (department) => department.courses, {
    nullable: false,
  })
  @JoinColumn({ name: "department_id" })
  department!: Department;

  @ManyToOne(() => Instructor, (instructor) => instructor.courses, {
    nullable: true,
  })
  @JoinColumn({ name: "instructor_id" })
  instructor?: Instructor | null;

  @OneToMany(() => Exam, (exam) => exam.course)
  exams?: Exam[];
}
