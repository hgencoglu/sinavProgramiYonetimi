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

  @Column()
  firstName!: string;

  @Column()
  lastName!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ nullable: true })
  phone?: string;

  @ManyToOne(() => Department, (department) => department.instructors, {
    nullable: false,
  })
  department!: Department;

  @OneToMany(() => Course, (course) => course.instructor)
  courses!: Course[];
}
