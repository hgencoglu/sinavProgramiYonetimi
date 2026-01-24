import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Course } from "./Course";
import { Department } from "./Department";

@Entity({ name: "instructors" })
export class Instructor {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100, name: "first_name" })
  firstName!: string;

  @Column({ type: "varchar", length: 100, name: "last_name" })
  lastName!: string;

  @Column({ type: "varchar", length: 150, unique: true })
  email!: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  phone?: string;

  @ManyToOne(() => Department, (department) => department.instructors, {
    nullable: false,
  })
  @JoinColumn({ name: "department_id" })
  department!: Department;

  @OneToMany(() => Course, (course) => course.instructor)
  courses!: Course[];
}
