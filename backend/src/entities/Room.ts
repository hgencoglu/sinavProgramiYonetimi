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

  @Column({ type: "int", name: "exam_capacity" })
  examCapacity!: number;

  @Column({ type: "varchar", length: 150, nullable: true })
  location?: string;

  @Column({ type: "varchar", length: 50, name: "room_type", default: "Derslik" })
  roomType!: string;

  @OneToMany(() => Exam, (exam) => exam.room)
  exams!: Exam[];
}
