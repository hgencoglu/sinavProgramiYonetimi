import { useEffect, useMemo, useState } from "react";
import { DndContext, DragEndEvent, DragStartEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { apiService } from "../api/ApiService";
import { Course, Department, Exam, ExamSlot, Room } from "../api/types";
import { ScheduleBoard } from "../components/ScheduleBoard";
import { DraggableCard } from "../components/DraggableCard";

interface PreparedExam {
  id: string;
  course: Course;
  room: Room;
  allocatedCount: number;
}

export const SchedulePage = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [slots, setSlots] = useState<ExamSlot[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [preparedExams, setPreparedExams] = useState<PreparedExam[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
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
  const [preparedExamContextMenu, setPreparedExamContextMenu] = useState<{
    preparedExamId: string;
    courseId: string;
    x: number;
    y: number;
  } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ examId: string } | null>(null);
  const [moveSlotDialog, setMoveSlotDialog] = useState<{
    examId: string;
    slotId: string;
  } | null>(null);
  const [moveDayDialog, setMoveDayDialog] = useState<{
    examId: string;
    slotId: string;
  } | null>(null);
  const [moveRoomDialog, setMoveRoomDialog] = useState<{
    examId: string;
    roomId: string;
  } | null>(null);
  const [showRoomsDialog, setShowRoomsDialog] = useState<{
    examId: string;
  } | null>(null);
  const [allocationResult, setAllocationResult] = useState<{
    courseName: string;
    allocations: { roomName: string; allocatedCount: number }[];
  } | null>(null);
  const [autoAllocateDialog, setAutoAllocateDialog] = useState<{
    courseId: string;
    selectedRoomIds: string[];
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
    
    // Her 5 saniyede bir verileri otomatik olarak yenile (diğer kullanıcıların değişikliklerini görmek için)
    const interval = setInterval(() => {
      loadData().catch((err) => {
        // Sessizce hata yok say (polling sırasında hata olursa kullanıcıyı rahatsız etme)
        console.error("Otomatik yenileme hatası:", err);
      });
    }, 5000); // 5 saniye
    
    return () => clearInterval(interval);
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
    
    // Bölüm ve dönem filtrelemesi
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

    // Sıralama
    const sorted = [...departmentAndTermFiltered].sort((a, b) => {
      const codeA = `${a.departmentShortCode}-${a.courseCode}`;
      const codeB = `${b.departmentShortCode}-${b.courseCode}`;
      return codeA.localeCompare(codeB, "tr", { numeric: true, sensitivity: "base" });
    });
    
    return { courses: sorted, allocatedByCourse };
  }, [courses, exams, selectedDepartmentId, selectedTerm]);



  const handleAutoAllocate = (courseId: string) => {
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

    // Dialog'u aç
    setAutoAllocateDialog({
      courseId,
      selectedRoomIds: [],
    });
  };

  const executeAutoAllocate = async () => {
    if (!autoAllocateDialog || autoAllocateDialog.selectedRoomIds.length === 0) {
      setError("En az bir derslik secmelisiniz");
      return;
    }

    setError(null);
    setIsLoading(true);
    
    const course = courses.find((item) => item.id === autoAllocateDialog.courseId);
    if (!course) {
      setAutoAllocateDialog(null);
      setIsLoading(false);
      return;
    }

    const totalStudents = course.examSetting?.studentCount ?? 0;
    const courseExams = exams.filter((exam) => exam.course.id === course.id);
    const allocatedTotal = courseExams.reduce(
      (sum, exam) => sum + (exam.allocatedCount ?? 0),
      0
    );
    const remaining = totalStudents - allocatedTotal;

    const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
    
    // Seçilen derslikleri filtrele ve sırala
    const selectedRooms = autoAllocateDialog.selectedRoomIds
      .map((roomId) => rooms.find((r) => r.id === roomId))
      .filter((room): room is Room => {
        if (!room) return false;
        if (requiredRoomType && room.roomType !== requiredRoomType) return false;
        return true;
      })
      .sort((a, b) => a.capacity - b.capacity);

    if (selectedRooms.length === 0) {
      setError("Seçilen derslikler uygun degil");
      setAutoAllocateDialog(null);
      setIsLoading(false);
      return;
    }

    // Toplam exam kapasitesini kontrol et
    const totalExamCapacity = selectedRooms.reduce((sum, r) => sum + (r.examCapacity ?? r.capacity), 0);
    if (remaining > totalExamCapacity) {
      setError(`Seçilen dersliklerin toplam sınav kapasitesi (${totalExamCapacity}) yetersiz. ${remaining} öğrenci yerleştirilemedi.`);
      setAutoAllocateDialog(null);
      setIsLoading(false);
      return;
    }

    // Her derslik için examCapacity kullan
    const roomAllocations = selectedRooms.map((r) => ({
      room: r,
      maxAllocation: r.examCapacity ?? r.capacity,
    }));

    // Öğrencileri otomatik olarak dağıt
    let left = remaining;
    const allocations: { roomId: string; allocatedCount: number }[] = [];

    for (let i = 0; i < roomAllocations.length; i++) {
      const { room: candidateRoom, maxAllocation } = roomAllocations[i];
      const isLastRoom = i === roomAllocations.length - 1;

      if (isLastRoom) {
        if (left <= 0) break;
        // Son dersliğe kalan tüm öğrencileri yerleştir
        const finalAllocation = Math.min(left, maxAllocation);
        if (finalAllocation > 0) {
          allocations.push({
            roomId: candidateRoom.id,
            allocatedCount: finalAllocation,
          });
          left -= finalAllocation;
        }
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
    
    // Eğer hala öğrenci kaldıysa, önceki dersliklere dağıt
    if (left > 0) {
      for (let i = allocations.length - 2; i >= 0 && left > 0; i--) {
        const allocation = allocations[i];
        const room = selectedRooms.find((r) => r.id === allocation.roomId);
        if (!room) continue;
        
        const currentAllocation = allocation.allocatedCount;
        const maxPossible = room.examCapacity ?? room.capacity;
        const canAdd = maxPossible - currentAllocation;
        
        if (canAdd > 0) {
          const toAdd = Math.min(left, canAdd);
          allocation.allocatedCount += toAdd;
          left -= toAdd;
        }
      }
      
      // Eğer hala öğrenci kaldıysa, gerçekten kapasite yetersiz
      if (left > 0) {
        setError(`Seçilen dersliklerin toplam kapasitesi yetersiz. ${left} öğrenci yerleştirilemedi.`);
        setAutoAllocateDialog(null);
        setIsLoading(false);
        return;
      }
    }

    // Gerçek yerleştirme yapmak yerine, hazır dersler alanına ekle
    const newPreparedExams: PreparedExam[] = allocations.map((alloc) => {
      const room = rooms.find((r) => r.id === alloc.roomId);
      if (!room) {
        throw new Error(`Derslik bulunamadı: ${alloc.roomId}`);
      }
      return {
        id: `prepared-${Date.now()}-${Math.random()}`,
        course,
        room,
        allocatedCount: alloc.allocatedCount,
      };
    });
    
    setPreparedExams((prev) => [...prev, ...newPreparedExams]);
    setAutoAllocateDialog(null);
    setIsLoading(false);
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

  const handlePreparedExamContextMenu = (
    event: React.MouseEvent<HTMLDivElement>,
    preparedExamId: string,
    courseId: string
  ) => {
    event.preventDefault();
    setPreparedExamContextMenu({
      preparedExamId,
      courseId,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const handleRemovePreparedExam = () => {
    if (!preparedExamContextMenu) {
      return;
    }
    
    // O derse ait tüm hazır ders parçalarını kaldır
    setPreparedExams((prev) => 
      prev.filter((pe) => pe.course.id !== preparedExamContextMenu.courseId)
    );
    
    setPreparedExamContextMenu(null);
  };


  const removeExamFromSchedule = async (examId: string) => {
    setDeleteDialog({ examId });
  };

  const executeDeleteExam = async (scope: "group" | "room") => {
    if (!deleteDialog) {
      return;
    }
    
    const exam = exams.find((item) => item.id === deleteDialog.examId);
    if (!exam) {
      setDeleteDialog(null);
      return;
    }
    
    setError(null);
    setIsLoading(true);
    
    try {
      // Silmeden önce exam bilgilerini al
      let examsToDelete: Exam[] = [];
      
      if (scope === "room") {
        // Sadece bu derslikteki exam'ları bul (aynı ders, aynı slot, aynı derslik)
        examsToDelete = exams.filter(
          (e) => e.course.id === exam.course.id && 
                 e.slot.id === exam.slot.id && 
                 e.room.id === exam.room.id
        );
      } else {
        // Tüm dersliklerdeki exam'ları bul (aynı ders, aynı slot)
        examsToDelete = exams.filter(
          (e) => e.course.id === exam.course.id && 
                 e.slot.id === exam.slot.id
        );
      }
      
      // Exam'ları sil
      await apiService.deleteExam(deleteDialog.examId, scope);
      
      // Veritabanından güncel exam verilerini çek
      const freshExamData = await apiService.listExams();
      setExams(freshExamData);
      
      // Silinen exam'ları hazır dersler alanına ekle
      const newPreparedExams: PreparedExam[] = examsToDelete.map((deletedExam) => ({
        id: `prepared-${Date.now()}-${Math.random()}-${deletedExam.id}`,
        course: deletedExam.course,
        room: deletedExam.room,
        allocatedCount: deletedExam.allocatedCount,
      }));
      
      setPreparedExams((prev) => [...prev, ...newPreparedExams]);
      setDeleteDialog(null);
      setIsLoading(false);
    } catch (err) {
      setIsLoading(false);
      setError((err as Error).message);
    }
  };


  const handleExamContextMenu = (
    event: React.MouseEvent<HTMLDivElement>,
    examId: string
  ) => {
    event.preventDefault();
    setSelectedExamId(examId);
    setSelectedCourseId(null);
    setContextMenu({ examId, x: event.clientX, y: event.clientY });
  };

  const getAvailableSlotsForExam = (exam: Exam, allowDifferentDay: boolean = false) => {
    // Uygun dersliklerin olduğu slot'ları bul
    const requiredRoomType = exam.course.examSetting?.requiredRoomType ?? null;
    const available = slots.filter((slot) => {
      // Aynı gün mü? (eğer allowDifferentDay false ise)
      if (!allowDifferentDay && slot.dayOfWeek !== exam.slot.dayOfWeek) return false;
      
      // Bu slot için uygun derslik var mı?
      return rooms.some((room) => {
        if (requiredRoomType && room.roomType !== requiredRoomType) {
          return false;
        }
        // Derslik dolu mu?
        const occupied = exams.some(
          (item) => item.slot.id === slot.id && item.room.id === room.id
        );
        if (occupied) {
          return false;
        }
        return room.capacity >= exam.allocatedCount;
      });
    });

    return available.sort((a, b) => {
      // Önce güne göre, sonra saate göre sırala
      if (a.dayOfWeek !== b.dayOfWeek) {
        return a.dayOfWeek - b.dayOfWeek;
      }
      const timeA = `${a.startTime}-${a.endTime}`;
      const timeB = `${b.startTime}-${b.endTime}`;
      return timeA.localeCompare(timeB);
    });
  };

  const handleMoveExamToSlot = async () => {
    if (!moveSlotDialog) {
      return;
    }
    const exam = exams.find((item) => item.id === moveSlotDialog.examId);
    if (!exam) {
      setMoveSlotDialog(null);
      return;
    }
    setError(null);
    setIsLoading(true);
    
    // Aynı dersin tüm exam'larını bul (tüm dersliklerdeki ve tüm slot'lardaki)
    const courseExams = exams.filter((e) => e.course.id === exam.course.id);
    
    // Yeni slot için uygun derslik bul
    const newSlot = slots.find((s) => s.id === moveSlotDialog.slotId);
    if (!newSlot) {
      setError("Slot bulunamadi");
      setMoveSlotDialog(null);
      return;
    }
    
    const requiredRoomType = exam.course.examSetting?.requiredRoomType ?? null;
    const totalStudents = exam.course.examSetting?.studentCount ?? 0;
    
    // Tüm exam'ları sil
    for (const existingExam of courseExams) {
      try {
        await apiService.deleteExam(existingExam.id, "group");
      } catch (err) {
        console.error("Mevcut exam silinirken hata:", err);
      }
    }
    
    // Veritabanından güncel exam verilerini çek
    const freshExamDataAfterDelete = await apiService.listExams();
    setExams(freshExamDataAfterDelete);
    
    // Yeni slot için uygun derslikleri bul
    const availableRooms = rooms.filter((room) => {
      if (requiredRoomType && room.roomType !== requiredRoomType) {
        return false;
      }
      const occupied = freshExamDataAfterDelete.some(
        (item) => item.slot.id === newSlot.id && item.room.id === room.id
      );
      if (occupied) {
        return false;
      }
      return true;
    });
    
    if (availableRooms.length === 0) {
      setError("Yeni slot icin uygun derslik bulunamadi");
      setMoveSlotDialog(null);
      return;
    }
    
    // Küçükten büyüğe sırala (kapasiteye göre)
    const sortedRooms = [...availableRooms].sort((a, b) => a.capacity - b.capacity);
    
    // Öğrencileri dağıt
    let remaining = totalStudents;
    const allocations: { roomId: string; allocatedCount: number }[] = [];
    
    for (let i = 0; i < sortedRooms.length; i++) {
      const room = sortedRooms[i];
      const isLastRoom = i === sortedRooms.length - 1;
      
      if (isLastRoom) {
        if (remaining > 0) {
          allocations.push({
            roomId: room.id,
            allocatedCount: remaining,
          });
        }
        break;
      }
      
      if (remaining > 0) {
        const maxAllocation = Math.floor(room.capacity * 0.9);
        const allocated = Math.min(maxAllocation, remaining);
        allocations.push({
          roomId: room.id,
          allocatedCount: allocated,
        });
        remaining -= allocated;
      }
    }
    
    // Tüm yerleştirmeleri yap
    const errors: string[] = [];
    const createdExamIds: string[] = [];
    let sessionId: string | null = null;
    
    for (const allocation of allocations) {
      try {
        const response = await apiService.createExam({
          courseId: exam.course.id,
          slotId: newSlot.id,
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
        // Veritabanından güncel exam verilerini çek ve state'i güncelle
        const freshExamDataAfterError = await apiService.listExams();
        setExams(freshExamDataAfterError);
        setMoveSlotDialog(null);
        setIsLoading(false);
        setError(`Sınavlar oluşturulamadı. Hata: ${errors.slice(0, 3).join(" | ")}`);
        return;
      }
    }
    
    // Veritabanından güncel exam verilerini çek ve state'i güncelle
    const freshExamData = await apiService.listExams();
    setExams(freshExamData);
    setMoveSlotDialog(null);
    setIsLoading(false);
    
    if (errors.length > 0) {
      setError(errors.slice(0, 3).join(" | "));
    }
  };

  const handleMoveExamToDay = async () => {
    if (!moveDayDialog) {
      return;
    }
    const exam = exams.find((item) => item.id === moveDayDialog.examId);
    if (!exam) {
      setMoveDayDialog(null);
      return;
    }
    setError(null);
    setIsLoading(true);
    
    // Aynı dersin tüm exam'larını bul (tüm dersliklerdeki ve tüm slot'lardaki)
    const courseExams = exams.filter((e) => e.course.id === exam.course.id);
    
    // Yeni slot için uygun derslik bul
    const newSlot = slots.find((s) => s.id === moveDayDialog.slotId);
    if (!newSlot) {
      setError("Slot bulunamadi");
      setMoveDayDialog(null);
      return;
    }
    
    const requiredRoomType = exam.course.examSetting?.requiredRoomType ?? null;
    const totalStudents = exam.course.examSetting?.studentCount ?? 0;
    
    // Tüm exam'ları sil
    for (const existingExam of courseExams) {
      try {
        await apiService.deleteExam(existingExam.id, "group");
      } catch (err) {
        console.error("Mevcut exam silinirken hata:", err);
      }
    }
    
    // Veritabanından güncel exam verilerini çek
    const freshExamDataAfterDelete = await apiService.listExams();
    setExams(freshExamDataAfterDelete);
    
    // Yeni slot için uygun derslikleri bul
    const availableRooms = rooms.filter((room) => {
      if (requiredRoomType && room.roomType !== requiredRoomType) {
        return false;
      }
      const occupied = freshExamDataAfterDelete.some(
        (item) => item.slot.id === newSlot.id && item.room.id === room.id
      );
      if (occupied) {
        return false;
      }
      return true;
    });
    
    if (availableRooms.length === 0) {
      setError("Yeni slot icin uygun derslik bulunamadi");
      setMoveDayDialog(null);
      return;
    }
    
    // Küçükten büyüğe sırala (kapasiteye göre)
    const sortedRooms = [...availableRooms].sort((a, b) => a.capacity - b.capacity);
    
    // Öğrencileri dağıt
    let remaining = totalStudents;
    const allocations: { roomId: string; allocatedCount: number }[] = [];
    
    for (let i = 0; i < sortedRooms.length; i++) {
      const room = sortedRooms[i];
      const isLastRoom = i === sortedRooms.length - 1;
      
      if (isLastRoom) {
        if (remaining > 0) {
          allocations.push({
            roomId: room.id,
            allocatedCount: remaining,
          });
        }
        break;
      }
      
      if (remaining > 0) {
        const maxAllocation = Math.floor(room.capacity * 0.9);
        const allocated = Math.min(maxAllocation, remaining);
        allocations.push({
          roomId: room.id,
          allocatedCount: allocated,
        });
        remaining -= allocated;
      }
    }
    
    // Tüm yerleştirmeleri yap
    const errors: string[] = [];
    const createdExamIds: string[] = [];
    let sessionId: string | null = null;
    
    for (const allocation of allocations) {
      try {
        const response = await apiService.createExam({
          courseId: exam.course.id,
          slotId: newSlot.id,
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
        // Veritabanından güncel exam verilerini çek ve state'i güncelle
        const freshExamDataAfterError = await apiService.listExams();
        setExams(freshExamDataAfterError);
        setMoveDayDialog(null);
        setIsLoading(false);
        setError(`Sınavlar oluşturulamadı. Hata: ${errors.slice(0, 3).join(" | ")}`);
        return;
      }
    }
    
    // Veritabanından güncel exam verilerini çek ve state'i güncelle
    const freshExamData = await apiService.listExams();
    setExams(freshExamData);
    setMoveDayDialog(null);
    setIsLoading(false);
    
    if (errors.length > 0) {
      setError(errors.slice(0, 3).join(" | "));
    }
  };

  const handleMoveExamToRoom = async () => {
    if (!moveRoomDialog) {
      return;
    }
    const exam = exams.find((item) => item.id === moveRoomDialog.examId);
    if (!exam) {
      setMoveRoomDialog(null);
      return;
    }
    setError(null);
    setIsLoading(true);
    
    // Sadece tıklanan exam'ın bulunduğu derslikteki exam'ları bul (aynı ders, aynı slot, aynı derslik)
    const relatedExams = exams.filter(
      (e) => e.course.id === exam.course.id && 
             e.slot.id === exam.slot.id && 
             e.room.id === exam.room.id
    );
    
    // Yeni dersliği bul
    const targetRoom = rooms.find((r) => r.id === moveRoomDialog.roomId);
    if (!targetRoom) {
      setError("Derslik bulunamadi");
      setMoveRoomDialog(null);
      setIsLoading(false);
      return;
    }
    
    // Eğer aynı dersliğe taşınıyorsa işlem yapma
    if (targetRoom.id === exam.room.id) {
      setMoveRoomDialog(null);
      setIsLoading(false);
      return;
    }
    
    const requiredRoomType = exam.course.examSetting?.requiredRoomType ?? null;
    if (requiredRoomType && targetRoom.roomType !== requiredRoomType) {
      setError("Bu ders icin gerekli derslik turu uygun degil");
      setMoveRoomDialog(null);
      setIsLoading(false);
      return;
    }
    
    // Toplam öğrenci sayısını hesapla (sadece bu derslikteki kısımlar için)
    const totalStudents = relatedExams.reduce(
      (sum, e) => sum + (e.allocatedCount ?? 0),
      0
    );
    
    // Sadece bu derslikteki exam'ları sil
    for (const existingExam of relatedExams) {
      try {
        await apiService.deleteExam(existingExam.id, "room");
      } catch (err) {
        console.error("Mevcut exam silinirken hata:", err);
      }
    }
    
    // Veritabanından güncel exam verilerini çek
    const freshExamDataAfterDelete = await apiService.listExams();
    setExams(freshExamDataAfterDelete);
    
    // Yeni dersliğe sadece bu derslikteki öğrencileri yerleştir
    const errors: string[] = [];
    let sessionId: string | null = relatedExams[0]?.sessionId ?? null;
    
    try {
      const response = await apiService.createExam({
        courseId: exam.course.id,
        slotId: exam.slot.id,
        roomId: moveRoomDialog.roomId,
        allocatedCount: totalStudents,
        sessionId: sessionId ?? undefined,
      });
      if (response.warning) {
        errors.push(response.warning);
      }
    } catch (err) {
      const errorMessage = (err as Error).message;
      errors.push(errorMessage);
    }
    
    // Veritabanından güncel exam verilerini çek ve state'i güncelle
    const freshExamData = await apiService.listExams();
    setExams(freshExamData);
    setMoveRoomDialog(null);
    setIsLoading(false);
    
    if (errors.length > 0) {
      const uniqueErrors = Array.from(new Set(errors));
      if (uniqueErrors.some((e) => e.includes("Bu ders icin gerekli derslik turu uygun degil"))) {
        setToast(uniqueErrors.find((e) => e.includes("Bu ders icin gerekli derslik turu uygun degil")) || "");
      } else {
        setError(uniqueErrors.slice(0, 3).join(" | "));
      }
    }
  };

  useEffect(() => {
    const closeMenu = () => {
      setContextMenu(null);
      setCourseContextMenu(null);
      setPreparedExamContextMenu(null);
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

  const handleDragStart = (event: DragStartEvent) => {
    // Sürükleme başladı
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (!over) {
      return;
    }

    // Hazır derslerden sürükle-bırak
    if (active.data.current?.type === "preparedExam") {
      const preparedExamId = active.data.current.preparedExamId as string;
      const preparedExam = preparedExams.find((pe) => pe.id === preparedExamId);
      
      if (!preparedExam) {
        return;
      }

      // Hedef cell formatı: "cell:slotId:roomId"
      if (typeof over.id === "string" && over.id.startsWith("cell:")) {
        const parts = over.id.split(":");
        if (parts.length === 3) {
          const slotId = parts[1];
          const roomId = parts[2];
          
          // Slot ve room kontrolü
          const slot = slots.find((s) => s.id === slotId);
          const room = rooms.find((r) => r.id === roomId);
          
          if (!slot || !room) {
            setError("Slot veya derslik bulunamadı");
            return;
          }
          
          // Derslik uygun mu?
          const requiredRoomType = preparedExam.course.examSetting?.requiredRoomType ?? null;
          if (requiredRoomType && room.roomType !== requiredRoomType) {
            setError("Bu ders için gerekli derslik türü uygun değil");
            return;
          }
          
          // Bu slot ve derslikte başka sınav var mı?
          const occupied = exams.some(
            (exam) => exam.slot.id === slotId && exam.room.id === roomId
          );
          if (occupied) {
            setError("Bu slot ve derslikte zaten bir sınav var");
            return;
          }
          
          // Kapasite kontrolü
          if (preparedExam.allocatedCount > (room.examCapacity ?? room.capacity)) {
            setError("Derslik kapasitesi yetersiz");
            return;
          }
          
          // Gerçek exam oluştur
          setError(null);
          setIsLoading(true);
          
          try {
            await apiService.createExam({
              courseId: preparedExam.course.id,
              slotId: slotId,
              roomId: roomId,
              allocatedCount: preparedExam.allocatedCount,
            });
            
            // Hazır dersler listesinden kaldır
            setPreparedExams((prev) => prev.filter((pe) => pe.id !== preparedExamId));
            
            // Veritabanından güncel exam verilerini çek
            const freshExamData = await apiService.listExams();
            setExams(freshExamData);
            setIsLoading(false);
            setToast("Sınav başarıyla yerleştirildi");
          } catch (err) {
            setIsLoading(false);
            setError((err as Error).message);
          }
        }
      }
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
    <div className="page">
        {isLoading && (
          <div className="loading-overlay">
            <div className="loading-spinner">
              <div className="loading-logo">İZU</div>
              <div className="loading-text">İşlem yapılıyor...</div>
            </div>
          </div>
        )}
        <h2>Sınav Programı</h2>

        {toast && <div className="toast">{toast}</div>}
        {error && <div className="error">{error}</div>}

        <div className="schedule-layout">
        <div className="schedule-sidebars">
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
            <div className="card-list">
              {unscheduledCourses.courses.map((course) => {
                const instructorName = course.instructor
                  ? `${course.instructor.firstName} ${course.instructor.lastName}`
                  : "Akademisyen yok";
                
                // Kalan öğrenci sayısını hesapla (unscheduledCourses içindeki allocatedByCourse'u kullan)
                const totalStudents = course.examSetting?.studentCount ?? 0;
                const allocatedTotal = unscheduledCourses.allocatedByCourse[course.id] ?? 0;
                const remaining = totalStudents > 0 ? totalStudents - allocatedTotal : totalStudents;
                
                const extra =
                  course.examSetting && course.examSetting.studentCount !== null
                    ? ` | ${remaining > 0 ? `${remaining}/${totalStudents}` : totalStudents} öğrenci, ${course.examSetting.durationMinutes} dk`
                    : "";
                return (
                  <div
                    key={course.id}
                    className={`card ${selectedCourseId === course.id ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedCourseId(course.id);
                      setSelectedExamId(null);
                    }}
                    onContextMenu={(e) => handleCourseContextMenu(e, course.id)}
                    style={{ cursor: "pointer", marginBottom: "8px" }}
                  >
                    {`${course.departmentShortCode}-${course.courseCode} - ${course.name} | ${instructorName}${extra}`}
                  </div>
                );
              })}
              {unscheduledCourses.courses.length === 0 && <p>Tum dersler yerlesmis.</p>}
            </div>
          </aside>

          <aside className="schedule-sidebar card">
            <h3>Hazır Olan Dersler</h3>
            <div className="card-list">
              {preparedExams.map((preparedExam) => {
                const instructorName = preparedExam.course.instructor
                  ? `${preparedExam.course.instructor.firstName} ${preparedExam.course.instructor.lastName}`
                  : "Akademisyen yok";
                
                const extra =
                  preparedExam.course.examSetting
                    ? ` | ${preparedExam.allocatedCount} öğrenci, ${preparedExam.course.examSetting.durationMinutes} dk`
                    : ` | ${preparedExam.allocatedCount} öğrenci`;
                
                return (
                  <div key={preparedExam.id} style={{ marginBottom: "8px" }}>
                    <DraggableCard
                      id={`prepared:${preparedExam.id}`}
                      label={`${preparedExam.course.departmentShortCode}-${preparedExam.course.courseCode} - ${preparedExam.course.name} | ${instructorName} | ${preparedExam.room.name}${extra}`}
                      data={{ type: "preparedExam", preparedExamId: preparedExam.id }}
                      className="prepared-exam-card"
                      onContextMenu={(e) => handlePreparedExamContextMenu(e, preparedExam.id, preparedExam.course.id)}
                    />
                  </div>
                );
              })}
              {preparedExams.length === 0 && <p>Hazır ders yok.</p>}
            </div>
          </aside>
        </div>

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
                allExams={exams}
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
                setMoveSlotDialog({ examId: contextMenu.examId, slotId: "" });
                setContextMenu(null);
              }}
            >
              Başka Slota Taşı
            </button>
            <button
              type="button"
              onClick={() => {
                setMoveDayDialog({ examId: contextMenu.examId, slotId: "" });
                setContextMenu(null);
              }}
            >
              Başka Güne Taşı
            </button>
            <button
              type="button"
              onClick={() => {
                setMoveRoomDialog({ examId: contextMenu.examId, roomId: "" });
                setContextMenu(null);
              }}
            >
              Başka Dersliğe Taşı
            </button>
            <button
              type="button"
              onClick={() => {
                setShowRoomsDialog({ examId: contextMenu.examId });
                setContextMenu(null);
              }}
            >
              Bu Sınavın Dersliklerini Göster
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
              Dersi sınava hazırla
            </button>
          </div>
        )}

        {preparedExamContextMenu && (
          <div
            className="context-menu"
            style={{ top: preparedExamContextMenu.y, left: preparedExamContextMenu.x }}
          >
            <button
              type="button"
              onClick={() => {
                handleRemovePreparedExam();
              }}
            >
              Kaldır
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

        {moveSlotDialog && (() => {
          const exam = exams.find((item) => item.id === moveSlotDialog.examId);
          if (!exam) {
            return null;
          }
          const availableSlots = getAvailableSlotsForExam(exam);
          const weekDayLabels: Record<number, string> = {
            1: "Pazartesi",
            2: "Salı",
            3: "Çarşamba",
            4: "Perşembe",
            5: "Cuma",
            6: "Cumartesi",
            7: "Pazar",
          };
          return (
            <div className="modal-backdrop">
              <div className="modal card">
                <h3>Slot Seç</h3>
                <p className="muted">
                  Aynı günde boş ve uygun dersliklerin olduğu slot'lar listelenir.
                </p>
                <select
                  value={moveSlotDialog.slotId}
                  onChange={(event) =>
                    setMoveSlotDialog({ ...moveSlotDialog, slotId: event.target.value })
                  }
                >
                  <option value="">Slot seçiniz</option>
                  {availableSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {weekDayLabels[slot.dayOfWeek]} - {slot.startTime}-{slot.endTime}
                    </option>
                  ))}
                </select>
                <div className="actions">
                  <button
                    type="button"
                    disabled={!moveSlotDialog.slotId}
                    onClick={handleMoveExamToSlot}
                  >
                    Taşı
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setMoveSlotDialog(null)}
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {moveDayDialog && (() => {
          const exam = exams.find((item) => item.id === moveDayDialog.examId);
          if (!exam) {
            return null;
          }
          const availableSlots = getAvailableSlotsForExam(exam, true);
          const weekDayLabels: Record<number, string> = {
            1: "Pazartesi",
            2: "Salı",
            3: "Çarşamba",
            4: "Perşembe",
            5: "Cuma",
            6: "Cumartesi",
            7: "Pazar",
          };
          return (
            <div className="modal-backdrop">
              <div className="modal card">
                <h3>Gün ve Slot Seç</h3>
                <p className="muted">
                  Tüm günlerde boş ve uygun dersliklerin olduğu slot'lar listelenir.
                </p>
                <select
                  value={moveDayDialog.slotId}
                  onChange={(event) =>
                    setMoveDayDialog({ ...moveDayDialog, slotId: event.target.value })
                  }
                >
                  <option value="">Slot seçiniz</option>
                  {availableSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {weekDayLabels[slot.dayOfWeek]} - {slot.startTime}-{slot.endTime}
                    </option>
                  ))}
                </select>
                <div className="actions">
                  <button
                    type="button"
                    disabled={!moveDayDialog.slotId}
                    onClick={handleMoveExamToDay}
                  >
                    Taşı
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setMoveDayDialog(null)}
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {moveRoomDialog && (() => {
          const exam = exams.find((item) => item.id === moveRoomDialog.examId);
          if (!exam) {
            return null;
          }
          
          // Aynı slot'ta uygun derslikleri bul
          const requiredRoomType = exam.course.examSetting?.requiredRoomType ?? null;
          const availableRooms = rooms.filter((room) => {
            if (requiredRoomType && room.roomType !== requiredRoomType) {
              return false;
            }
            // Aynı slot'ta dolu mu kontrol et
            const occupied = exams.some(
              (item) => item.slot.id === exam.slot.id && item.room.id === room.id && item.course.id !== exam.course.id
            );
            if (occupied) {
              return false;
            }
            return true;
          });

          return (
            <div className="modal-backdrop">
              <div className="modal card">
                <h3>Derslik Seç</h3>
                <p className="muted">
                  Aynı gün ve saatte boş ve uygun derslikler listelenir.
                </p>
                <select
                  value={moveRoomDialog.roomId}
                  onChange={(event) =>
                    setMoveRoomDialog({ ...moveRoomDialog, roomId: event.target.value })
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
                    disabled={!moveRoomDialog.roomId}
                    onClick={handleMoveExamToRoom}
                  >
                    Taşı
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setMoveRoomDialog(null)}
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {showRoomsDialog && (() => {
          const exam = exams.find((item) => item.id === showRoomsDialog.examId);
          if (!exam) {
            return null;
          }
          // Aynı ders ve aynı slot'taki tüm exam'ları bul
          const relatedExams = exams.filter(
            (e) => e.course.id === exam.course.id && e.slot.id === exam.slot.id
          );
          // sessionId varsa, aynı sessionId'ye sahip exam'ları da ekle
          const sessionExams = exam.sessionId
            ? exams.filter(
                (e) => e.sessionId === exam.sessionId && 
                       e.course.id === exam.course.id &&
                       e.slot.id !== exam.slot.id
              )
            : [];
          const allRelatedExams = [...relatedExams, ...sessionExams];
          const uniqueRooms = Array.from(
            new Map(allRelatedExams.map((e) => [e.room.id, e.room])).values()
          );
          return (
            <div className="modal-backdrop">
              <div className="modal card">
                <h3>Bu Sınavın Derslikleri</h3>
                <p className="muted">
                  <strong>{exam.course.departmentShortCode}-{exam.course.courseCode} - {exam.course.name}</strong> dersinin sınavı aşağıdaki dersliklerde yapılıyor:
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: "16px 0" }}>
                  {uniqueRooms.map((room) => {
                    const roomExams = allRelatedExams.filter((e) => e.room.id === room.id);
                    const totalStudents = roomExams.reduce(
                      (sum, e) => sum + (e.allocatedCount ?? 0),
                      0
                    );
                    return (
                      <li key={room.id} style={{ padding: "8px 0", borderBottom: "1px solid #e2e8f0" }}>
                        <strong>{room.name}</strong> ({room.roomType}) - {totalStudents} öğrenci
                        {roomExams.length > 1 && (
                          <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                            {roomExams.map((e, idx) => (
                              <span key={e.id}>
                                {e.slot.startTime}-{e.slot.endTime}
                                {idx < roomExams.length - 1 ? ", " : ""}
                              </span>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <div className="actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setShowRoomsDialog(null)}
                  >
                    Kapat
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {autoAllocateDialog && (() => {
          const course = courses.find((item) => item.id === autoAllocateDialog.courseId);
          if (!course) {
            return null;
          }

          const requiredRoomType = course.examSetting?.requiredRoomType ?? null;
          
          // Kursun bölüm ID'lerini al
          const courseDepartmentIds = course.departments?.map((dept) => dept.id) ?? [];
          
          // Tüm uygun slotları bul
          const availableSlots = slots.filter((slot) => {
            // Aynı bölüm ve dönemde aynı gün başka sınav var mı kontrol et
            if (courseDepartmentIds.length > 0) {
              const hasSameDayConflict = exams.some((exam) => {
                // Kendi dersinin exam'larını hariç tut
                if (exam.course.id === course.id) return false;
                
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

          // Tüm uygun derslikleri listele (sadece requiredRoomType kontrolü ile)
          const availableRooms = rooms.filter((room) => {
            if (requiredRoomType && room.roomType !== requiredRoomType) return false;
            return true;
          });

          const toggleRoomSelection = (roomId: string) => {
            setAutoAllocateDialog((prev) => {
              if (!prev) return null;
              const isSelected = prev.selectedRoomIds.includes(roomId);
              return {
                ...prev,
                selectedRoomIds: isSelected
                  ? prev.selectedRoomIds.filter((id) => id !== roomId)
                  : [...prev.selectedRoomIds, roomId],
              };
            });
          };

          return (
            <div className="modal-backdrop">
              <div className="modal card" style={{ maxWidth: "600px" }}>
                <h3>Otomatik Yerleştirme - Derslik Seçimi</h3>
                <p className="muted">
                  <strong>{course.departmentShortCode}-{course.courseCode} - {course.name}</strong> dersini yerleştirmek için derslik seçin:
                </p>
                
                {availableRooms.length === 0 ? (
                  <p style={{ color: "#ef4444", margin: "16px 0" }}>
                    Uygun derslik bulunamadı.
                  </p>
                ) : (
                  <>
                    <div style={{ marginTop: "8px", color: "#64748b", fontSize: "14px" }}>
                      {autoAllocateDialog.selectedRoomIds.length > 0
                        ? (() => {
                            const selectedRoomsList = rooms.filter((r) =>
                              autoAllocateDialog.selectedRoomIds.includes(r.id)
                            );
                            const totalCapacity = selectedRoomsList.reduce(
                              (sum, r) => sum + (r.examCapacity ?? r.capacity),
                              0
                            );
                            return `Seçilen sınıfların toplam kapasitesi: ${totalCapacity}`;
                          })()
                        : "Seçilen sınıfların toplam kapasitesi: 0"}
                    </div>
                    <div style={{ margin: "16px 0", maxHeight: "400px", overflowY: "auto" }}>
                      {availableRooms
                        .sort((a, b) => a.capacity - b.capacity)
                        .map((room) => {
                          const isSelected = autoAllocateDialog.selectedRoomIds.includes(room.id);
                          return (
                            <label
                              key={room.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                padding: "12px",
                                marginBottom: "8px",
                                border: isSelected ? "2px solid #3b82f6" : "1px solid #e2e8f0",
                                borderRadius: "8px",
                                cursor: "pointer",
                                backgroundColor: isSelected ? "#eff6ff" : "#fff",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleRoomSelection(room.id)}
                                style={{ marginRight: "12px", width: "18px", height: "18px" }}
                              />
                              <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: "600" }}>
                                  {room.name} ({room.roomType})
                                </div>
                                <div style={{ fontSize: "14px", color: "#64748b", marginTop: "4px" }}>
                                  Kapasite: {room.capacity} | Sınav Kapasitesi: {room.examCapacity} öğrenci
                                </div>
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  </>
                )}

                <div className="actions" style={{ flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setAutoAllocateDialog(null)}
                  >
                    İptal
                  </button>
                  <button
                    type="button"
                    className="primary"
                    onClick={executeAutoAllocate}
                    disabled={autoAllocateDialog.selectedRoomIds.length === 0 || availableRooms.length === 0}
                  >
                    Yerleştir
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
    </DndContext>
  );
};

