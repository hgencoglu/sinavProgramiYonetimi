import {
  Column,
  Entity,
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

  @Column({ type: "varchar", length: 100 })
  firstName!: string;

  @Column({ type: "varchar", length: 100 })
  lastName!: string;

  @Column({ type: "varchar", length: 150, unique: true })
  email!: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  phone?: string;

  @ManyToOne(() => Department, (department) => department.instructors, {
    nullable: false,
  })
  department!: Department;

  @OneToMany(() => Course, (course) => course.instructor)
  courses!: Course[];
}
