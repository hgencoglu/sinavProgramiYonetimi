import { useEffect, useMemo, useState } from "react";
import { DndContext, DragEndEvent, DragStartEvent, useDroppable, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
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
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    examId: string;
    x: number;
    y: number;
  } | null>(null);
  const [moveDialog, setMoveDialog] = useState<{
    examId: string;
    roomId: string;
  } | null>(null);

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

  const sortedDepartments = useMemo(
    () => [...departments].sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [departments]
  );

  const sortedRoomsForSelect = useMemo(
    () => [...rooms].sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [rooms]
  );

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
    const allocatedByCourse = exams.reduce<Record<string, number>>((acc, exam) => {
      acc[exam.course.id] = (acc[exam.course.id] ?? 0) + (exam.allocatedCount ?? 0);
      return acc;
    }, {});
    const filtered = courses.filter((course) => {
      const totalStudents = course.examSetting?.studentCount ?? 0;
      const allocated = allocatedByCourse[course.id] ?? 0;
      if (totalStudents > 0) {
        return allocated < totalStudents;
      }
      return allocated === 0;
    });
    return filtered.filter((course) => {
      if (
        selectedDepartmentId &&
        !(course.departments ?? []).some((dept) => dept.id === selectedDepartmentId)
      ) {
        return false;
      }
      if (selectedTerm && course.term !== Number(selectedTerm)) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) =>
      a.code.localeCompare(b.code, "tr", { numeric: true, sensitivity: "base" })
    );
    return sorted;
  }, [courses, exams, selectedDepartmentId, selectedTerm]);


  const handleDropCourse = async (courseId: string, slotId: string, roomId: string) => {
    setError(null);
    try {
      let warningShown = false;
      const course = courses.find((item) => item.id === courseId);
      const room = rooms.find((item) => item.id === roomId);
      if (!course || !room) {
        return;
      }

      const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
      if (requiredRoomType && room.roomType !== requiredRoomType) {
        setError("Bu ders icin gerekli derslik turu uygun degil");
        return;
      }

      const courseExams = exams.filter((exam) => exam.course.id === courseId);
      const existingSlot = courseExams[0]?.slot.id;
      if (existingSlot && existingSlot !== slotId) {
        setError("Ders farkli bir zaman dilimine atanmis");
        return;
      }

      const totalStudents = course.examSetting?.studentCount ?? 0;
      const allocatedTotal = courseExams.reduce(
        (sum, exam) => sum + (exam.allocatedCount ?? 0),
        0
      );
      const remaining = totalStudents > 0 ? totalStudents - allocatedTotal : totalStudents;
      if (totalStudents > 0 && remaining <= 0) {
        setError("Ders zaten yerlestirilmis");
        return;
      }

      if (totalStudents > 0 && room.capacity < remaining) {
        const availableRooms = rooms.filter((candidate) => {
          const occupied = exams.some(
            (exam) => exam.slot.id === slotId && exam.room.id === candidate.id
          );
          if (occupied) {
            return false;
          }
          if (requiredRoomType && candidate.roomType !== requiredRoomType) {
            return false;
          }
          return true;
        });

        const sortedRooms = [
          room,
          ...availableRooms.filter((candidate) => candidate.id !== room.id),
        ].sort((a, b) => b.capacity - a.capacity);

        const minCount = (() => {
          let count = 0;
          let left = remaining;
          for (const candidate of sortedRooms) {
            count += 1;
            left -= candidate.capacity;
            if (left <= 0) {
              return count;
            }
          }
          return Infinity;
        })();

        if (!Number.isFinite(minCount)) {
          setError("Yeterli derslik kapasitesi bulunamadi");
          return;
        }

        const approved = confirm(
          "Derslik kapasitesi yetersiz. Dersi bolmek ister misiniz?"
        );
        if (!approved) {
          return;
        }

        const requested = prompt(
          `Kac derslige bolmek istiyorsunuz? (Min ${minCount})`
        );
        if (requested === null) {
          return;
        }
        const requestedCount = requested ? Number(requested) : minCount;
        if (!Number.isFinite(requestedCount) || requestedCount < minCount) {
          setError("Secilen derslik sayisi yeterli degil");
          return;
        }

        const selectedRooms = sortedRooms.slice(
          0,
          Math.min(requestedCount, sortedRooms.length)
        );
        if (selectedRooms.length < requestedCount) {
          setError("Yeterli bos derslik yok");
          return;
        }

        let left = remaining;
        for (const candidate of selectedRooms) {
          if (left <= 0) {
            break;
          }
          const allocated = Math.min(candidate.capacity, left);
          const response = await apiService.createExam({
            courseId,
            slotId,
            roomId: candidate.id,
            allocatedCount: allocated,
          });
          if (response.warning) {
            setError(response.warning);
            if (!warningShown) {
              warningShown = true;
              alert(response.warning);
            }
          }
          left -= allocated;
        }
      } else {
        const allocatedCount = totalStudents > 0 ? remaining : undefined;
        const response = await apiService.createExam({
          courseId,
          slotId,
          roomId,
          allocatedCount,
        });
        if (response.warning) {
          setError(response.warning);
          alert(response.warning);
        }
      }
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
      const response = await apiService.updateExam(examId, {
        courseId: exam.course.id,
        slotId,
        roomId,
        allocatedCount: exam.allocatedCount,
      });
      if (response.warning) {
        setError(response.warning);
        alert(response.warning);
      }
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

  const handleDragStart = (event: DragStartEvent) => {
    console.log("Drag başladı:", { activeId: event.active.id, activeData: event.active.data.current });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) {
      console.log("Drag iptal edildi: over yok");
      return;
    }

    const overId = String(over.id);
    const activeId = String(active.id);
    console.log("Drag end:", { activeId, overId, activeData: active.data.current });

    if (overId === "unscheduled-drop") {
      const data = active.data.current as { type: string; examId?: string };
      if (data.type === "exam" && data.examId) {
        removeExamFromSchedule(data.examId);
      }
      return;
    }

    // cell:slotId:roomId formatını parse et
    if (!overId.startsWith("cell:")) {
      console.warn("Beklenmeyen over.id formatı:", overId);
      return;
    }

    const parts = overId.split(":");
    if (parts.length !== 3) {
      console.warn("Hatalı cell ID formatı:", overId);
      return;
    }

    const [, slotId, roomId] = parts;
    if (!slotId || !roomId) {
      console.warn("Eksik slotId veya roomId:", { slotId, roomId });
      return;
    }

    const data = active.data.current as { type: string; courseId?: string; examId?: string };
    if (data.type === "course" && data.courseId) {
      console.log("Ders bırakılıyor:", { courseId: data.courseId, slotId, roomId });
      handleDropCourse(data.courseId, slotId, roomId);
    } else if (data.type === "exam" && data.examId) {
      console.log("Sınav taşınıyor:", { examId: data.examId, slotId, roomId });
      handleDropExam(data.examId, slotId, roomId);
    } else {
      console.warn("Bilinmeyen drag tipi veya eksik ID:", data);
    }
  };

  const { setNodeRef: setUnscheduledRef, isOver: isOverUnscheduled } = useDroppable({
    id: "unscheduled-drop",
  });

  // Touch ve pointer desteği için sensors
  // Distance: 5px - daha hassas drag başlatma
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  const handleExamContextMenu = (
    event: React.MouseEvent<HTMLDivElement>,
    examId: string
  ) => {
    event.preventDefault();
    setSelectedExamId(examId);
    setSelectedCourseId(null);
    setContextMenu({ examId, x: event.clientX, y: event.clientY });
  };

  const getAvailableRoomsForExam = (exam: Exam) => {
    const requiredRoomType = exam.course.examSetting?.requiredRoomType ?? null;
    const available = rooms.filter((room) => {
      if (requiredRoomType && room.roomType !== requiredRoomType) {
        return false;
      }
      if (room.id === exam.room.id) {
        return true;
      }
      const occupied = exams.some(
        (item) => item.slot.id === exam.slot.id && item.room.id === room.id
      );
      if (occupied) {
        return false;
      }
      return room.capacity >= exam.allocatedCount;
    });

    return available.sort((a, b) => a.name.localeCompare(b.name, "tr"));
  };

  const handleMoveExam = async () => {
    if (!moveDialog) {
      return;
    }
    const exam = exams.find((item) => item.id === moveDialog.examId);
    if (!exam) {
      setMoveDialog(null);
      return;
    }
    setError(null);
    try {
      const response = await apiService.updateExam(exam.id, {
        courseId: exam.course.id,
        slotId: exam.slot.id,
        roomId: moveDialog.roomId,
        allocatedCount: exam.allocatedCount,
      });
      if (response.warning) {
        setError(response.warning);
        alert(response.warning);
      }
      await loadData();
      setMoveDialog(null);
    } catch (err) {
      setError((err as Error).message);
    }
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


      {error && <div className="error">{error}</div>}

      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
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
                {sortedDepartments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Dönem
              <select
                value={selectedTerm}
                onChange={(event) => setSelectedTerm(event.target.value)}
              >
                <option value="">Tüm Dönemler</option>
                {Array.from({ length: 8 }, (_, index) => index + 1).map((term) => (
                  <option key={term} value={term}>
                    {term}
                  </option>
                ))}
              </select>
            </label>
              <div
              className={`card-list ${isOverUnscheduled ? "drop-over" : ""}`}
              ref={setUnscheduledRef}
            >
              {unscheduledCourses.map((course) => {
                const instructorName = course.instructor
                  ? `${course.instructor.firstName} ${course.instructor.lastName}`
                  : "Akademisyen yok";
                const extra =
                  course.examSetting && course.examSetting.studentCount !== null
                    ? ` | ${course.examSetting.studentCount} öğrenci, ${course.examSetting.durationMinutes} dk`
                    : "";
                return (
                  <DraggableCard
                    key={course.id}
                    id={`course:${course.id}`}
                    label={`${course.code} - ${course.name} | ${instructorName}${extra}`}
                    data={{ type: "course", courseId: course.id }}
                    isSelected={selectedCourseId === course.id}
                    onClick={() => {
                      setSelectedCourseId(course.id);
                      setSelectedExamId(null);
                    }}
                  />
                );
              })}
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
                  {sortedRoomsForSelect.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name} ({room.capacity}) - {room.roomType}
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
            <button
              type="button"
              onClick={() => {
                setMoveDialog({ examId: contextMenu.examId, roomId: "" });
                setContextMenu(null);
              }}
            >
              Başka Dersliğe Taşı
            </button>
          </div>
        )}

        {moveDialog && (() => {
          const exam = exams.find((item) => item.id === moveDialog.examId);
          if (!exam) {
            return null;
          }
          const availableRooms = getAvailableRoomsForExam(exam);
          return (
            <div className="modal-backdrop">
              <div className="modal card">
                <h3>Derslik Seç</h3>
                <p className="muted">
                  Aynı gün ve saatte boş ve kapasitesi uygun derslikler listelenir.
                </p>
                <select
                  value={moveDialog.roomId}
                  onChange={(event) =>
                    setMoveDialog({ ...moveDialog, roomId: event.target.value })
                  }
                >
                  <option value="">Derslik seçiniz</option>
                  {availableRooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name} ({room.capacity}) - {room.roomType}
                    </option>
                  ))}
                </select>
                <div className="actions">
                  <button
                    type="button"
                    disabled={!moveDialog.roomId}
                    onClick={handleMoveExam}
                  >
                    Taşı
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setMoveDialog(null)}
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </DndContext>
    </div>
  );
};
