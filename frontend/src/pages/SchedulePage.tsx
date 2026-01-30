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
  const [toast, setToast] = useState<string | null>(null);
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
  const [courseContextMenu, setCourseContextMenu] = useState<{
    courseId: string;
    x: number;
    y: number;
  } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ examId: string } | null>(null);
  const [moveDialog, setMoveDialog] = useState<{
    examId: string;
    roomId: string;
  } | null>(null);
  const [allocationResult, setAllocationResult] = useState<{
    courseName: string;
    allocations: { roomName: string; allocatedCount: number }[];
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

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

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
    const departmentAndTermFiltered = filtered.filter((course) => {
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

    const sorted = [...departmentAndTermFiltered].sort((a, b) => {
      const codeA = `${a.departmentShortCode}-${a.courseCode}`;
      const codeB = `${b.departmentShortCode}-${b.courseCode}`;
      return codeA.localeCompare(codeB, "tr", { numeric: true, sensitivity: "base" });
    });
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
        setToast("Bu ders icin gerekli derslik turu uygun degil");
        return;
      }

      const courseExams = exams.filter((exam) => exam.course.id === courseId);
      const existingSlot = courseExams[0]?.slot.id;
      
      // Eğer ders zaten başka slot'a atanmışsa, mevcut exam'ları sil
      if (existingSlot && existingSlot !== slotId && courseExams.length > 0) {
        // Tüm mevcut exam'ları sil (group olarak - tüm parçaları)
        for (const existingExam of courseExams) {
          try {
            await apiService.deleteExam(existingExam.id, "group");
          } catch (err) {
            console.error("Mevcut exam silinirken hata:", err);
          }
        }
        // Verileri yeniden yükle
        await loadData();
      }

      // Aynı dersin daha önce yerleştirilmiş parçalarından sessionId'yi al
      const existingSessionId = courseExams[0]?.sessionId ?? null;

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
        // Manuel yerleştirme: Sadece bu dersliğe sığan kadar öğrenci yerleştir
        const maxAllocation = Math.floor(room.capacity * 0.9);
        const allocatedCount = Math.min(remaining, maxAllocation);
        
        if (allocatedCount <= 0) {
          setError("Derslik kapasitesi yetersiz");
          return;
        }
        
        try {
          const response = await apiService.createExam({
            courseId,
            slotId,
            roomId,
            allocatedCount,
            sessionId: existingSessionId ?? undefined,
          });
          if (response.warning) {
            setError(response.warning);
            alert(response.warning);
          }
          await loadData();
          return;
        } catch (err) {
          const errorMessage = (err as Error).message;
          if (errorMessage.includes("Bu ders icin gerekli derslik turu uygun degil")) {
            setToast(errorMessage);
            return;
          } else {
            setError(errorMessage);
            return;
          }
        }
      }
      
      // Tek derslik yeterli olduğunda da %90 kapasite kuralını uygula
      let allocatedCount: number | undefined;
      if (totalStudents > 0) {
        // Derslik kapasitesinin %90'ını hesapla
        const maxAllocation = Math.floor(room.capacity * 0.9);
        // Kalan öğrenci sayısı ile %90 kapasite arasından küçük olanı kullan
        allocatedCount = Math.min(remaining, maxAllocation);
      }
      
      try {
        const response = await apiService.createExam({
          courseId,
          slotId,
          roomId,
          allocatedCount,
          sessionId: existingSessionId ?? undefined,
        });
        if (response.warning) {
          setError(response.warning);
          alert(response.warning);
        }
        await loadData();
      } catch (err) {
        const errorMessage = (err as Error).message;
        if (errorMessage.includes("Bu ders icin gerekli derslik turu uygun degil")) {
          setToast(errorMessage);
          return;
        } else {
          setError(errorMessage);
          return;
        }
      }
    } catch (err) {
      const errorMessage = (err as Error).message;
      if (errorMessage.includes("Bu ders icin gerekli derslik turu uygun degil")) {
        setToast(errorMessage);
      } else {
        setError(errorMessage);
      }
    }
  };

  const handleAutoAllocate = async (courseId: string) => {
    setCourseContextMenu(null);
    setError(null);
    
    const course = courses.find((item) => item.id === courseId);
    if (!course) {
      return;
    }

    const totalStudents = course.examSetting?.studentCount ?? 0;
    if (totalStudents <= 0) {
      setError("Ders icin ogrenci sayisi tanimli degil");
      return;
    }

    const courseExams = exams.filter((exam) => exam.course.id === courseId);
    const allocatedTotal = courseExams.reduce(
      (sum, exam) => sum + (exam.allocatedCount ?? 0),
      0
    );
    const remaining = totalStudents - allocatedTotal;
    if (remaining <= 0) {
      setError("Ders zaten yerlestirilmis");
      return;
    }

    const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
    
    // Kursun bölüm ID'lerini al
    const courseDepartmentIds = course.departments?.map((dept) => dept.id) ?? [];
    
    // Tüm uygun slotları ve derslikleri bul
    const availableSlots = slots.filter((slot) => {
      // Aynı bölüm ve dönemde aynı gün başka sınav var mı kontrol et
      if (courseDepartmentIds.length > 0) {
        const hasSameDayConflict = exams.some((exam) => {
          // Kendi dersinin exam'larını hariç tut
          if (exam.course.id === courseId) return false;
          
          // Aynı gün mü?
          if (exam.slot.dayOfWeek !== slot.dayOfWeek) return false;
          
          // Aynı dönem mi?
          if (exam.course.term !== course.term) return false;
          
          // Aynı bölümlerden biri mi?
          const examDepartmentIds = exam.course.departments?.map((dept) => dept.id) ?? [];
          const hasCommonDepartment = courseDepartmentIds.some((deptId) =>
            examDepartmentIds.includes(deptId)
          );
          
          return hasCommonDepartment;
        });
        
        // Eğer aynı gün başka sınav varsa, bu slot'u atla
        if (hasSameDayConflict) return false;
      }
      
      // Bu slot için uygun derslik var mı kontrol et
      return rooms.some((room) => {
        const occupied = exams.some(
          (exam) => exam.slot.id === slot.id && exam.room.id === room.id
        );
        if (occupied) return false;
        if (requiredRoomType && room.roomType !== requiredRoomType) return false;
        return true;
      });
    });

    if (availableSlots.length === 0) {
      setError("Uygun zaman dilimi bulunamadi");
      return;
    }

    // İlk uygun slot ve derslikleri kullan
    const selectedSlot = availableSlots[0];
    const availableRooms = rooms.filter((candidate) => {
      const occupied = exams.some(
        (exam) => exam.slot.id === selectedSlot.id && exam.room.id === candidate.id
      );
      if (occupied) return false;
      if (requiredRoomType && candidate.roomType !== requiredRoomType) return false;
      return true;
    });

    if (availableRooms.length === 0) {
      setError("Uygun derslik bulunamadi");
      return;
    }

    // Küçükten büyüğe sırala (kapasiteye göre)
    const sortedRooms = [...availableRooms].sort((a, b) => a.capacity - b.capacity);

    // Her derslik için %90 kapasite hesapla
    const roomAllocations = sortedRooms.map((r) => ({
      room: r,
      maxAllocation: Math.floor(r.capacity * 0.9),
    }));

    // Toplam maksimum yerleştirme kapasitesini hesapla
    const totalMaxCapacity = roomAllocations.reduce(
      (sum, item) => sum + item.maxAllocation,
      0
    );

    if (totalMaxCapacity < remaining) {
      setError("Yeterli derslik kapasitesi bulunamadi");
      return;
    }

    // Öğrencileri otomatik olarak dağıt
    let left = remaining;
    const allocations: { roomId: string; allocatedCount: number }[] = [];

    for (let i = 0; i < roomAllocations.length; i++) {
      const { room: candidateRoom, maxAllocation } = roomAllocations[i];
      const isLastRoom = i === roomAllocations.length - 1;

      if (isLastRoom) {
        if (left <= 0) break;
        allocations.push({
          roomId: candidateRoom.id,
          allocatedCount: left,
        });
        break;
      }

      if (left > 0) {
        const allocated = Math.min(maxAllocation, left);
        allocations.push({
          roomId: candidateRoom.id,
          allocatedCount: allocated,
        });
        left -= allocated;
      }
    }

    // Tüm yerleştirmeleri yap
    const errors: string[] = [];
    const createdExamIds: string[] = [];
    let sessionId: string | null = null;
    
    for (const allocation of allocations) {
      try {
        const response = await apiService.createExam({
          courseId,
          slotId: selectedSlot.id,
          roomId: allocation.roomId,
          allocatedCount: allocation.allocatedCount,
          sessionId: sessionId ?? undefined,
        });
        createdExamIds.push(response.exam.id);
        sessionId = response.exam.sessionId ?? sessionId;
        if (response.warning) {
          errors.push(response.warning);
        }
      } catch (err) {
        const errorMessage = (err as Error).message;
        errors.push(`Derslik ${allocation.roomId}: ${errorMessage}`);
        // Rollback: oluşturulan sınavları sil
        for (const examId of createdExamIds) {
          try {
            await apiService.deleteExam(examId);
          } catch {
            // ignore
          }
        }
        await loadData();
        setError(`Sınavlar oluşturulamadı. Hata: ${errors.slice(0, 3).join(" | ")}`);
        return;
      }
    }
    
    await loadData();
    
    if (errors.length > 0) {
      setError(errors.slice(0, 3).join(" | "));
    } else if (allocations.length > 0) {
      const allocationDetails = allocations.map((alloc) => {
        const room = rooms.find((r) => r.id === alloc.roomId);
        return {
          roomName: room?.name || "Bilinmeyen derslik",
          allocatedCount: alloc.allocatedCount,
        };
      });
      setAllocationResult({
        courseName: `${course.departmentShortCode}-${course.courseCode} - ${course.name}`,
        allocations: allocationDetails,
      });
    }
  };

  const handleCourseContextMenu = (
    event: React.MouseEvent<HTMLDivElement>,
    courseId: string
  ) => {
    event.preventDefault();
    setSelectedCourseId(courseId);
    setSelectedExamId(null);
    setCourseContextMenu({
      courseId,
      x: event.clientX,
      y: event.clientY,
      });
  };

  const handleDropExam = async (examId: string, slotId: string, roomId: string) => {
    const exam = exams.find((item) => item.id === examId);
    if (!exam) {
      return;
    }
    setError(null);
    
    // Eğer exam aynı slot'a taşınıyorsa sadece derslik değişiyor demektir
    const isSameSlot = exam.slot.id === slotId;
    
    // Eğer farklı slot'a taşınıyorsa, aynı dersin diğer exam'larını kontrol et
    if (!isSameSlot) {
      const courseExams = exams.filter((e) => e.course.id === exam.course.id);
      const otherSlotExams = courseExams.filter((e) => e.slot.id !== exam.slot.id);
      
      // Eğer aynı dersin başka slot'larda exam'ları varsa, onları da taşı veya sil
      if (otherSlotExams.length > 0) {
        // Tüm exam'ları yeni slot'a taşı
        // Önce mevcut exam'ları sil
        for (const otherExam of courseExams) {
          try {
            await apiService.deleteExam(otherExam.id, "group");
          } catch (err) {
            console.error("Mevcut exam silinirken hata:", err);
          }
        }
        // Verileri yeniden yükle
        await loadData();
        
        // Şimdi yeni slot'a tüm öğrencileri yerleştir
        const totalStudents = exam.course.examSetting?.studentCount ?? 0;
        const course = exam.course;
        const room = rooms.find((r) => r.id === roomId);
        
        if (totalStudents > 0 && room) {
          // Yeni slot'a yerleştir (handleDropCourse mantığını buraya kopyala)
          const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
          if (requiredRoomType && room.roomType !== requiredRoomType) {
            setToast("Bu ders icin gerekli derslik turu uygun degil");
            return;
          }
          
          // %90 kapasite kuralını uygula
          const maxAllocation = Math.floor(room.capacity * 0.9);
          const allocatedCount = Math.min(totalStudents, maxAllocation);
          
          try {
            const response = await apiService.createExam({
              courseId: course.id,
              slotId,
              roomId,
              allocatedCount,
            });
            if (response.warning) {
              setError(response.warning);
              alert(response.warning);
            }
            await loadData();
            return;
          } catch (err) {
            const errorMessage = (err as Error).message;
            if (errorMessage.includes("Bu ders icin gerekli derslik turu uygun degil")) {
              setToast(errorMessage);
            } else {
              setError(errorMessage);
            }
            return;
          }
        }
      }
    }
    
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
      const errorMessage = (err as Error).message;
      if (errorMessage.includes("Bu ders icin gerekli derslik turu uygun degil")) {
        setToast(errorMessage);
      } else if (errorMessage.includes("Ders farkli bir zaman dilimine atanmis")) {
        // Bu durumda mevcut exam'ları silip yeni slot'a taşı
        const courseExams = exams.filter((e) => e.course.id === exam.course.id);
        for (const existingExam of courseExams) {
          try {
            await apiService.deleteExam(existingExam.id, "group");
          } catch (deleteErr) {
            console.error("Mevcut exam silinirken hata:", deleteErr);
          }
        }
        await loadData();
        
        // Yeni slot'a yerleştir
        const totalStudents = exam.course.examSetting?.studentCount ?? 0;
        const course = exam.course;
        const room = rooms.find((r) => r.id === roomId);
        
        if (totalStudents > 0 && room) {
          const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
          if (requiredRoomType && room.roomType !== requiredRoomType) {
            setToast("Bu ders icin gerekli derslik turu uygun degil");
            return;
          }
          
          const maxAllocation = Math.floor(room.capacity * 0.9);
          const allocatedCount = Math.min(totalStudents, maxAllocation);
          
          try {
            const response = await apiService.createExam({
              courseId: course.id,
              slotId,
              roomId,
              allocatedCount,
            });
            if (response.warning) {
              setError(response.warning);
              alert(response.warning);
            }
            await loadData();
          } catch (createErr) {
            const createErrorMessage = (createErr as Error).message;
            if (createErrorMessage.includes("Bu ders icin gerekli derslik turu uygun degil")) {
              setToast(createErrorMessage);
            } else {
              setError(createErrorMessage);
            }
          }
        }
      } else {
        setError(errorMessage);
      }
    }
  };

  const removeExamFromSchedule = async (examId: string) => {
    setDeleteDialog({ examId });
  };

  const executeDeleteExam = async (scope: "group" | "room") => {
    if (!deleteDialog) {
      return;
    }
    setError(null);
    try {
      await apiService.deleteExam(deleteDialog.examId, scope);
      await loadData();
      setDeleteDialog(null);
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
      const errorMessage = (err as Error).message;
      if (errorMessage.includes("Bu ders icin gerekli derslik turu uygun degil")) {
        setToast(errorMessage);
      } else {
        setError(errorMessage);
      }
    }
  };

  useEffect(() => {
    const closeMenu = () => {
      setContextMenu(null);
      setCourseContextMenu(null);
    };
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

      {toast && <div className="toast">{toast}</div>}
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
                
                // Kalan öğrenci sayısını hesapla
                const totalStudents = course.examSetting?.studentCount ?? 0;
                const courseExams = exams.filter((exam) => exam.course.id === course.id);
                const allocatedTotal = courseExams.reduce(
                  (sum, exam) => sum + (exam.allocatedCount ?? 0),
                  0
                );
                const remaining = totalStudents > 0 ? totalStudents - allocatedTotal : totalStudents;
                
                const extra =
                  course.examSetting && course.examSetting.studentCount !== null
                    ? ` | ${remaining > 0 ? `${remaining}/${totalStudents}` : totalStudents} öğrenci, ${course.examSetting.durationMinutes} dk`
                    : "";
                return (
                  <div key={course.id}>
                    <DraggableCard
                      id={`course:${course.id}`}
                      label={`${course.departmentShortCode}-${course.courseCode} - ${course.name} | ${instructorName}${extra}`}
                      data={{ type: "course", courseId: course.id }}
                      isSelected={selectedCourseId === course.id}
                      onClick={() => {
                        setSelectedCourseId(course.id);
                        setSelectedExamId(null);
                      }}
                      onContextMenu={(e) => handleCourseContextMenu(e, course.id)}
                    />
                  </div>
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

        {courseContextMenu && (
          <div
            className="context-menu"
            style={{ top: courseContextMenu.y, left: courseContextMenu.x }}
          >
            <button
              type="button"
              onClick={() => {
                handleAutoAllocate(courseContextMenu.courseId);
              }}
            >
              Otomatik Yerleştir
            </button>
          </div>
        )}

        {deleteDialog && (
          <div className="modal-backdrop">
            <div className="modal card">
              <h3>Silme Onayı</h3>
              <p className="muted">
                Sadece bu derslikteki/laboratuvardaki yerleşimi mi silmek
                istiyorsunuz yoksa tüm derslikteki/laboratuvardakileri mi?
              </p>
              <div className="actions">
                <button type="button" onClick={() => executeDeleteExam("group")}>
                  Tüm Derslikler
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => executeDeleteExam("room")}
                >
                  Sadece Bu Derslik
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setDeleteDialog(null)}
                >
                  Vazgeç
                </button>
              </div>
            </div>
          </div>
        )}

        {allocationResult && (
          <div className="modal-backdrop">
            <div className="modal card">
              <h3>Otomatik Programlama Sonucu</h3>
              <p className="muted">
                <strong>{allocationResult.courseName}</strong> dersi aşağıdaki dersliklere yerleştirildi:
              </p>
              <ul style={{ listStyle: "none", padding: 0, margin: "16px 0" }}>
                {allocationResult.allocations.map((alloc, index) => (
                  <li key={index} style={{ padding: "8px 0", borderBottom: "1px solid #e2e8f0" }}>
                    <strong>{alloc.roomName}</strong>: {alloc.allocatedCount} öğrenci
                  </li>
                ))}
              </ul>
              <div className="actions">
                <button
                  type="button"
                  onClick={() => setAllocationResult(null)}
                >
                  Kapat
                </button>
              </div>
            </div>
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
