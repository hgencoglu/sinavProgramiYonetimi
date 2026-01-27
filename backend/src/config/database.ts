import { DataSource } from "typeorm";
import { env } from "./env";
import { Course } from "../entities/Course";
import { Department } from "../entities/Department";
import { Exam } from "../entities/Exam";
import { ExamSlot } from "../entities/ExamSlot";
import { Instructor } from "../entities/Instructor";
import { ExamSetting } from "../entities/ExamSetting";
import { LocalUser } from "../entities/LocalUser";
import { Room } from "../entities/Room";
import { User } from "../entities/User";

export const AppDataSource = new DataSource({
  type: "postgres",
  host: env.db.host,
  port: env.db.port,
  username: env.db.user,
  password: env.db.password,
  database: env.db.name,
  entities: [
    Department,
    Instructor,
    Course,
    Room,
    ExamSlot,
    Exam,
    User,
    LocalUser,
    ExamSetting,
  ],
  synchronize: false,
});
