import { FormEvent, useEffect, useMemo, useState } from "react";
import { DndContext, DragEndEvent, useDroppable } from "@dnd-kit/core";
import { apiService } from "../api/ApiService";
import { Course, Department, Exam, ExamSlot, Room } from "../api/types";
import { ScheduleBoard } from "../components/ScheduleBoard";
import { DraggableCard } from "../components/DraggableCard";

export const SchedulePage = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [slots, setSlots] = useState<ExamSlot[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    examId: string;
    x: number;
    y: number;
  } | null>(null);
  const [slotForm, setSlotForm] = useState({
    dayOfWeek: 1,
    startTime: "",
    endTime: "",
  });

  const loadData = async () => {
    const [courseData, departmentData, roomData, slotData, examData] = await Promise.all([
      apiService.listCourses(),
      apiService.listDepartments(),
      apiService.listRooms(),
      apiService.listExamSlots(),
      apiService.listExams(),
    ]);
    setCourses(courseData);
    setDepartments(departmentData);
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
    const filtered = courses.filter((course) => !scheduled.has(course.id));
    if (!selectedDepartmentId) {
      return filtered;
    }
    return filtered.filter((course) => course.department.id === selectedDepartmentId);
  }, [courses, exams, selectedDepartmentId]);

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

  const removeExamFromSchedule = async (examId: string) => {
    setError(null);
    try {
      await apiService.deleteExam(examId);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) {
      return;
    }

    if (String(over.id) === "unscheduled-drop") {
      const data = active.data.current as { type: string; examId?: string };
      if (data.type === "exam" && data.examId) {
        removeExamFromSchedule(data.examId);
      }
      return;
    }

    const [, slotId, roomId] = String(over.id).split(":");
    if (!slotId || !roomId) {
      return;
    }

    const data = active.data.current as { type: string; courseId?: string; examId?: string };
    if (data.type === "course" && data.courseId) {
      handleDropCourse(data.courseId, slotId, roomId);
    }
    if (data.type === "exam" && data.examId) {
      handleDropExam(data.examId, slotId, roomId);
    }
  };

  const { setNodeRef: setUnscheduledRef, isOver: isOverUnscheduled } = useDroppable({
    id: "unscheduled-drop",
  });

  const handleExamContextMenu = (
    event: React.MouseEvent<HTMLDivElement>,
    examId: string
  ) => {
    event.preventDefault();
    setSelectedExamId(examId);
    setSelectedCourseId(null);
    setContextMenu({ examId, x: event.clientX, y: event.clientY });
  };

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };
    document.addEventListener("click", closeMenu);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("click", closeMenu);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) {
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selectedExamId) {
        removeExamFromSchedule(selectedExamId);
      }
    };
    document.addEventListener("keydown", handleKeydown);
    return () => document.removeEventListener("keydown", handleKeydown);
  }, [selectedExamId]);

  return (
    <div className="page">
      <h2>Sınav Programı (Sürükle - Bırak)</h2>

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

      <DndContext onDragEnd={handleDragEnd}>
        <div className="schedule-layout">
          <aside className="schedule-sidebar card">
            <h3>Atanmayan Dersler</h3>
            <label>
              Bölüm
              <select
                value={selectedDepartmentId}
                onChange={(event) => setSelectedDepartmentId(event.target.value)}
              >
                <option value="">Tüm Bölümler</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>
            <div
              className={`card-list ${isOverUnscheduled ? "drop-over" : ""}`}
              ref={setUnscheduledRef}
            >
              {unscheduledCourses.map((course) => (
                <DraggableCard
                  key={course.id}
                  id={`course:${course.id}`}
                  label={`${course.code} - ${course.name}`}
                  data={{ type: "course", courseId: course.id }}
                  isSelected={selectedCourseId === course.id}
                  onPointerDown={() => {
                    setSelectedCourseId(course.id);
                    setSelectedExamId(null);
                  }}
                />
              ))}
              {unscheduledCourses.length === 0 && <p>Tum dersler yerlesmis.</p>}
            </div>
          </aside>

          <div className="schedule-main">
            <div className="card form">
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

            {filteredRooms.length === 0 ? (
              <div className="card">Derslik seciniz.</div>
            ) : (
              <ScheduleBoard
                rooms={filteredRooms}
                slots={filteredSlots}
                exams={filteredExams}
                weekDays={weekDays}
                timeSlots={timeSlots}
                selectedExamId={selectedExamId}
                onExamSelect={(examId) => {
                  setSelectedExamId(examId);
                  setSelectedCourseId(null);
                }}
                onExamContextMenu={handleExamContextMenu}
              />
            )}
          </div>
        </div>

        {contextMenu && (
          <div
            className="context-menu"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          >
            <button
              type="button"
              onClick={() => {
                removeExamFromSchedule(contextMenu.examId);
                setContextMenu(null);
              }}
            >
              Programdan Kaldır
            </button>
          </div>
        )}
      </DndContext>
    </div>
  );
};
