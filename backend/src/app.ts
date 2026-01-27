import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { authRouter } from "./routes/authRoutes";
import { departmentRouter } from "./routes/departmentRoutes";
import { instructorRouter } from "./routes/instructorRoutes";
import { courseRouter } from "./routes/courseRoutes";
import { roomRouter } from "./routes/roomRoutes";
import { examSlotRouter } from "./routes/examSlotRoutes";
import { examRouter } from "./routes/examRoutes";
import { examSettingRouter } from "./routes/examSettingRoutes";
import { authMiddleware } from "./middleware/auth";
import { errorHandler } from "./middleware/errorHandler";

const app = express();

app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/departments", authMiddleware, departmentRouter);
app.use("/api/instructors", authMiddleware, instructorRouter);
app.use("/api/courses", authMiddleware, courseRouter);
app.use("/api/rooms", authMiddleware, roomRouter);
app.use("/api/exam-slots", authMiddleware, examSlotRouter);
app.use("/api/exams", authMiddleware, examRouter);
app.use("/api/exam-settings", authMiddleware, examSettingRouter);

app.use(errorHandler);

export { app };
