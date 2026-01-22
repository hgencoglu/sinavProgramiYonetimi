import { FormEvent, useEffect, useMemo, useState } from "react";
import { apiService } from "../api/ApiService";
import { Course, Exam, ExamSlot, Room } from "../api/types";
import { ScheduleBoard } from "../components/ScheduleBoard";

export const SchedulePage = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [slots, setSlots] = useState<ExamSlot[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [slotForm, setSlotForm] = useState({
    date: "",
    startTime: "",
    endTime: "",
  });

  const loadData = async () => {
    const [courseData, roomData, slotData, examData] = await Promise.all([
      apiService.listCourses(),
      apiService.listRooms(),
      apiService.listExamSlots(),
      apiService.listExams(),
    ]);
    setCourses(courseData);
    setRooms(roomData);
    setSlots(slotData);
    setExams(examData);
  };

  useEffect(() => {
    loadData().catch((err) => setError((err as Error).message));
  }, []);

  const unscheduledCourses = useMemo(() => {
    const scheduled = new Set(exams.map((exam) => exam.course.id));
    return courses.filter((course) => !scheduled.has(course.id));
  }, [courses, exams]);

  const handleSlotSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await apiService.createExamSlot(slotForm);
      setSlotForm({ date: "", startTime: "", endTime: "" });
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDropCourse = async (courseId: string, slotId: string, roomId: string) => {
    setError(null);
    try {
      await apiService.createExam({ courseId, slotId, roomId });
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDropExam = async (examId: string, slotId: string, roomId: string) => {
    const exam = exams.find((item) => item.id === examId);
    if (!exam) {
      return;
    }
    setError(null);
    try {
      await apiService.updateExam(examId, {
        courseId: exam.course.id,
        slotId,
        roomId,
      });
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="page">
      <h2>Sınav Programı (Sürükle - Bırak)</h2>
      <form className="card form" onSubmit={handleSlotSubmit}>
        <div className="form-grid">
          <label>
            Tarih
            <input
              type="date"
              value={slotForm.date}
              onChange={(event) =>
                setSlotForm({ ...slotForm, date: event.target.value })
              }
              required
            />
          </label>
          <label>
            Başlangıç
            <input
              type="time"
              value={slotForm.startTime}
              onChange={(event) =>
                setSlotForm({ ...slotForm, startTime: event.target.value })
              }
              required
            />
          </label>
          <label>
            Bitiş
            <input
              type="time"
              value={slotForm.endTime}
              onChange={(event) =>
                setSlotForm({ ...slotForm, endTime: event.target.value })
              }
              required
            />
          </label>
        </div>
        <button type="submit">Oturum Ekle</button>
      </form>

      {error && <div className="error">{error}</div>}

      <ScheduleBoard
        rooms={rooms}
        slots={slots}
        exams={exams}
        unscheduledCourses={unscheduledCourses}
        onDropCourse={handleDropCourse}
        onDropExam={handleDropExam}
      />
    </div>
  );
};
