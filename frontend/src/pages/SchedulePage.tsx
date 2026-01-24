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
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [slotForm, setSlotForm] = useState({
    dayOfWeek: 1,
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

  const filteredSlots = useMemo(() => slots, [slots]);

  const filteredRooms = useMemo(() => {
    if (!selectedRoomId) {
      return rooms;
    }
    return rooms.filter((room) => room.id === selectedRoomId);
  }, [rooms, selectedRoomId]);

  useEffect(() => {
    if (!selectedRoomId && rooms.length > 0) {
      setSelectedRoomId(rooms[0].id);
    }
  }, [rooms, selectedRoomId]);

  const weekDays = useMemo(
    () => [
      { value: 1, label: "Pazartesi" },
      { value: 2, label: "Sali" },
      { value: 3, label: "Carsamba" },
      { value: 4, label: "Persembe" },
      { value: 5, label: "Cuma" },
      { value: 6, label: "Cumartesi" },
      { value: 7, label: "Pazar" },
    ],
    []
  );

  const timeSlots = useMemo(() => {
    const unique = new Map<string, { startTime: string; endTime: string; slotIds: string[] }>();
    filteredSlots.forEach((slot) => {
      const key = `${slot.startTime}-${slot.endTime}`;
      if (!unique.has(key)) {
        unique.set(key, { startTime: slot.startTime, endTime: slot.endTime, slotIds: [] });
      }
      unique.get(key)!.slotIds.push(slot.id);
    });
    return Array.from(unique.values()).sort((a, b) =>
      `${a.startTime}-${a.endTime}`.localeCompare(`${b.startTime}-${b.endTime}`)
    );
  }, [filteredSlots]);

  const filteredExams = useMemo(() => {
    const slotIds = new Set(filteredSlots.map((slot) => slot.id));
    const roomIds = new Set(filteredRooms.map((room) => room.id));
    return exams.filter(
      (exam) => slotIds.has(exam.slot.id) && roomIds.has(exam.room.id)
    );
  }, [exams, filteredSlots, filteredRooms]);

  const unscheduledCourses = useMemo(() => {
    const scheduled = new Set(exams.map((exam) => exam.course.id));
    return courses.filter((course) => !scheduled.has(course.id));
  }, [courses, exams]);

  const handleSlotSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await apiService.createExamSlot(slotForm);
      setSlotForm({ dayOfWeek: 1, startTime: "", endTime: "" });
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

      <form className="card form" onSubmit={(event) => event.preventDefault()}>
        <div className="form-grid">
          <label>
            Derslik
            <select
              value={selectedRoomId}
              onChange={(event) => setSelectedRoomId(event.target.value)}
            >
              <option value="">Tüm Derslikler</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </form>

      <form className="card form" onSubmit={handleSlotSubmit}>
        <div className="form-grid">
          <label>
            Gun
            <select
              value={slotForm.dayOfWeek}
              onChange={(event) =>
                setSlotForm({ ...slotForm, dayOfWeek: Number(event.target.value) })
              }
              required
            >
              {weekDays.map((day) => (
                <option key={day.value} value={day.value}>
                  {day.label}
                </option>
              ))}
            </select>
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

      {filteredRooms.length === 0 ? (
        <div className="card">Derslik seciniz.</div>
      ) : (
      <ScheduleBoard
        rooms={filteredRooms}
        slots={filteredSlots}
        exams={filteredExams}
        unscheduledCourses={unscheduledCourses}
        onDropCourse={handleDropCourse}
        onDropExam={handleDropExam}
        weekDays={weekDays}
        timeSlots={timeSlots}
      />
      )}
    </div>
  );
};
