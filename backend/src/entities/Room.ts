import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { Exam } from "./Exam";

@Entity({ name: "rooms" })
export class Room {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ unique: true })
  name!: string;

  @Column()
  capacity!: number;

  @Column({ nullable: true })
  location?: string;

  @OneToMany(() => Exam, (exam) => exam.room)
  exams!: Exam[];
}
