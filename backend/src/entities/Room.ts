import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { Exam } from "./Exam";

@Entity({ name: "rooms" })
export class Room {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100, unique: true })
  name!: string;

  @Column({ type: "int" })
  capacity!: number;

  @Column({ type: "varchar", length: 150, nullable: true })
  location?: string;

  @OneToMany(() => Exam, (exam) => exam.room)
  exams!: Exam[];
}
