import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { Exam } from "./Exam";

@Entity({ name: "exam_slots" })
export class ExamSlot {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "int", name: "day_of_week" })
  dayOfWeek!: number;

  @Column({ type: "time", name: "start_time" })
  startTime!: string;

  @Column({ type: "time", name: "end_time" })
  endTime!: string;

  @OneToMany(() => Exam, (exam) => exam.slot)
  exams!: Exam[];
}
