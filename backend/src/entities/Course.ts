import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Department } from "./Department";
import { Instructor } from "./Instructor";
import { Exam } from "./Exam";
import { ExamSetting } from "./ExamSetting";

@Entity({ name: "courses" })
export class Course {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 20, name: "department_short_code" })
  departmentShortCode!: string;

  @Column({ type: "varchar", length: 50, name: "course_code" })
  courseCode!: string;

  @Column({ type: "varchar", length: 200 })
  name!: string;

  @Column({ type: "int" })
  term!: number;

  @ManyToMany(() => Department)
  @JoinTable({
    name: "course_departments",
    joinColumn: { name: "course_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "department_id", referencedColumnName: "id" },
  })
  departments?: Department[];

  @ManyToOne(() => Instructor, (instructor) => instructor.courses, {
    nullable: true,
  })
  @JoinColumn({ name: "instructor_id" })
  instructor?: Instructor | null;

  @OneToMany(() => Exam, (exam) => exam.course)
  exams?: Exam[];

  @OneToOne(() => ExamSetting, (setting) => setting.course)
  examSetting?: ExamSetting;
}
