import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Course } from "./Course";
import { ExamSlot } from "./ExamSlot";
import { Room } from "./Room";

@Entity({ name: "exams" })
export class Exam {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => Course, (course) => course.exams, { nullable: false })
  @JoinColumn({ name: "course_id" })
  course!: Course;

  @ManyToOne(() => ExamSlot, (slot) => slot.exams, { nullable: false })
  @JoinColumn({ name: "slot_id" })
  slot!: ExamSlot;

  @ManyToOne(() => Room, (room) => room.exams, { nullable: false })
  @JoinColumn({ name: "room_id" })
  room!: Room;

  @Column({ type: "uuid", name: "session_id", nullable: true })
  sessionId?: string | null;

  @Column({ type: "int", name: "allocated_count" })
  allocatedCount!: number;

  @Column({ type: "timestamp", name: "created_at", default: () => "CURRENT_TIMESTAMP" })
  createdAt!: Date;
}
