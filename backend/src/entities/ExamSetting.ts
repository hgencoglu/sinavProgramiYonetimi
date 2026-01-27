import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { Course } from "./Course";

@Entity({ name: "exam_settings" })
export class ExamSetting {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @OneToOne(() => Course, (course) => course.examSetting, { nullable: false })
  @JoinColumn({ name: "course_id" })
  course!: Course;

  @Column({ type: "int", name: "duration_minutes" })
  durationMinutes!: number;

  @Column({ type: "varchar", length: 50, name: "required_room_type", nullable: true })
  requiredRoomType?: string | null;

  @Column({ type: "int", name: "student_count", default: 0 })
  studentCount!: number;
}
