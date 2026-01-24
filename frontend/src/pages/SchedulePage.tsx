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
  const [selectedWeek, setSelectedWeek] = useState<string>("");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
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

  const weekOptions = useMemo(() => {
    const toDate = (value: string) => new Date(`${value}T00:00:00`);
    const format = (value: Date) => value.toISOString().slice(0, 10);
    const items = new Map<string, { label: string; slots: ExamSlot[] }>();

    slots.forEach((slot) => {
      const date = toDate(slot.date);
      const dayIndex = (date.getDay() + 6) % 7; // Monday = 0
      const start = new Date(date);
      start.setDate(date.getDate() - dayIndex);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);

      const key = format(start);
      const label = `${format(start)} - ${format(end)}`;
      if (!items.has(key)) {
        items.set(key, { label, slots: [] });
      }
      items.get(key)!.slots.push(slot);
    });

    return Array.from(items.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => ({ key, label: value.label, slots: value.slots }));
  }, [slots]);

  useEffect(() => {
    if (!selectedWeek && weekOptions.length > 0) {
      setSelectedWeek(weekOptions[0].key);
    }
  }, [selectedWeek, weekOptions]);

  const filteredSlots = useMemo(() => {
    if (!selectedWeek) {
      return slots;
    }
    const entry = weekOptions.find((item) => item.key === selectedWeek);
    return entry ? entry.slots : [];
  }, [slots, selectedWeek, weekOptions]);

  const filteredRooms = useMemo(() => {
    if (!selectedRoomId) {
      return rooms;
    }
    return rooms.filter((room) => room.id === selectedRoomId);
  }, [rooms, selectedRoomId]);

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

      <form className="card form" onSubmit={(event) => event.preventDefault()}>
        <div className="form-grid">
          <label>
            Hafta
            <select
              value={selectedWeek}
              onChange={(event) => setSelectedWeek(event.target.value)}
            >
              <option value="">Tüm Haftalar</option>
              {weekOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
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
        rooms={filteredRooms}
        slots={filteredSlots}
        exams={filteredExams}
        unscheduledCourses={unscheduledCourses}
        onDropCourse={handleDropCourse}
        onDropExam={handleDropExam}
      />
    </div>
  );
};
