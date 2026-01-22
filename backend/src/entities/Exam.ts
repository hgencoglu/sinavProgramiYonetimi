import {
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Course } from "./Course";
import { ExamSlot } from "./ExamSlot";
import { Room } from "./Room";

@Entity({ name: "exams" })
export class Exam {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @OneToOne(() => Course, (course) => course.exam, { nullable: false })
  @JoinColumn({ name: "course_id" })
  course!: Course;

  @ManyToOne(() => ExamSlot, (slot) => slot.exams, { nullable: false })
  @JoinColumn({ name: "slot_id" })
  slot!: ExamSlot;

  @ManyToOne(() => Room, (room) => room.exams, { nullable: false })
  @JoinColumn({ name: "room_id" })
  room!: Room;
}
