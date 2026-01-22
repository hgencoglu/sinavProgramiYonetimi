import { Column, Entity, ManyToOne, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { Department } from "./Department";
import { Instructor } from "./Instructor";
import { Exam } from "./Exam";

@Entity({ name: "courses" })
export class Course {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ unique: true })
  code!: string;

  @Column()
  name!: string;

  @ManyToOne(() => Department, (department) => department.courses, {
    nullable: false,
  })
  department!: Department;

  @ManyToOne(() => Instructor, (instructor) => instructor.courses, {
    nullable: true,
  })
  instructor?: Instructor | null;

  @OneToOne(() => Exam, (exam) => exam.course)
  exam?: Exam;
}
