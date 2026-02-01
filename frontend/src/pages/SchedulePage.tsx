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
  const [moveSlotDialog, setMoveSlotDialog] = useState<{
    examId: string;
    slotId: string;
  } | null>(null);
  const [showRoomsDialog, setShowRoomsDialog] = useState<{
    examId: string;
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

      // Güncel exam verilerini kullan (aynı slot'a birden fazla parça bırakılabilir)
      let courseExams = exams.filter((exam) => exam.course.id === courseId);
      const existingSlot = courseExams[0]?.slot.id;
      
      const totalStudents = course.examSetting?.studentCount ?? 0;
      
      // Eğer ders zaten başka slot'a atanmışsa, mevcut exam'ları sil
      if (existingSlot && existingSlot !== slotId && courseExams.length > 0) {
        // Önce mevcut allocated total'i hesapla (silmeden önce)
        const allocatedTotalBeforeDelete = courseExams.reduce(
          (sum, exam) => sum + (exam.allocatedCount ?? 0),
          0
        );
        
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
        // loadData() sonrası exams state'i güncellenmiş olacak, tekrar filtrele
        // Ama state güncellemesi asenkron olduğu için API'den tekrar çek
        const freshExamData = await apiService.listExams();
        courseExams = freshExamData.filter((exam) => exam.course.id === courseId);
        
        // Silme sonrası allocated total'i hesapla
        const allocatedTotal = courseExams.reduce(
          (sum, exam) => sum + (exam.allocatedCount ?? 0),
          0
        );
        const remaining = totalStudents > 0 ? totalStudents - allocatedTotal : totalStudents;
        
        // Aynı dersin daha önce yerleştirilmiş parçalarından sessionId'yi al
        const existingSessionId = courseExams[0]?.sessionId ?? null;
        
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
            // Veritabanından güncel exam verilerini çek ve state'i güncelle
            const freshExamData = await apiService.listExams();
            setExams(freshExamData);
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
        
        // Tek derslik yeterli olduğunda, kalan tüm öğrencileri yerleştir
        let allocatedCount: number | undefined;
        if (totalStudents > 0) {
          allocatedCount = remaining;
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
          // Veritabanından güncel exam verilerini çek ve state'i güncelle
          const freshExamData = await apiService.listExams();
          setExams(freshExamData);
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

      // Aynı slot'a aynı dersin birden fazla parçası bırakılabilir
      // Bu durumda, güncel exam verilerini kullanmak için API'den tekrar çek
      // ve state'i güncelle ki unscheduledCourses doğru hesaplansın
      const freshExamData = await apiService.listExams();
      setExams(freshExamData); // State'i güncelle
      courseExams = freshExamData.filter((exam) => exam.course.id === courseId);
      
      // Aynı dersin daha önce yerleştirilmiş parçalarından sessionId'yi al
      // Aynı slot'taki exam'ları da kontrol et (aynı slot'a birden fazla parça bırakılabilir)
      const sameSlotExams = courseExams.filter((exam) => exam.slot.id === slotId);
      const existingSessionId = sameSlotExams[0]?.sessionId ?? courseExams[0]?.sessionId ?? null;

      // Güncel allocated total'i hesapla (tüm slot'lardaki exam'lar dahil)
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
          // Veritabanından güncel exam verilerini çek ve state'i güncelle
          const freshExamData = await apiService.listExams();
          setExams(freshExamData);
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
      
      // Tek derslik yeterli olduğunda, kalan tüm öğrencileri yerleştir
      // (Son derslikte %90 kuralı uygulanmaz, tüm kalan öğrenciler yerleştirilir)
      let allocatedCount: number | undefined;
      if (totalStudents > 0) {
        // Kalan tüm öğrencileri yerleştir (kapasite kontrolü backend'de yapılır)
        allocatedCount = remaining;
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
        // Veritabanından güncel exam verilerini çek ve state'i güncelle
        const freshExamData = await apiService.listExams();
        setExams(freshExamData);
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
        // Veritabanından güncel exam verilerini çek ve state'i güncelle
        const freshExamDataAfterError = await apiService.listExams();
        setExams(freshExamDataAfterError);
        setError(`Sınavlar oluşturulamadı. Hata: ${errors.slice(0, 3).join(" | ")}`);
        return;
      }
    }
    
    // Veritabanından güncel exam verilerini çek ve state'i güncelle
    const freshExamData = await apiService.listExams();
    setExams(freshExamData);
    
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
            // Veritabanından güncel exam verilerini çek ve state'i güncelle
            const freshExamData = await apiService.listExams();
            setExams(freshExamData);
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
      // Veritabanından güncel exam verilerini çek ve state'i güncelle
      const freshExamData = await apiService.listExams();
      setExams(freshExamData);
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
        // Veritabanından güncel exam verilerini çek ve state'i güncelle
        const freshExamDataAfterDelete = await apiService.listExams();
        setExams(freshExamDataAfterDelete);
        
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
            // Veritabanından güncel exam verilerini çek ve state'i güncelle
            const freshExamData = await apiService.listExams();
            setExams(freshExamData);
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
      // Veritabanından güncel exam verilerini çek ve state'i güncelle
      const freshExamData = await apiService.listExams();
      setExams(freshExamData);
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

  const getAvailableSlotsForExam = (exam: Exam) => {
    // Aynı gün ve uygun dersliklerin olduğu slot'ları bul
    const requiredRoomType = exam.course.examSetting?.requiredRoomType ?? null;
    const available = slots.filter((slot) => {
      // Aynı gün mü?
      if (slot.dayOfWeek !== exam.slot.dayOfWeek) return false;
      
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
    
    // Aynı sessionId'ye sahip tüm exam'ları bul (multi-slot ve multi-room exam'lar için)
    const relatedExams = exam.sessionId
      ? exams.filter((e) => e.sessionId === exam.sessionId && e.course.id === exam.course.id)
      : [exam];
    
    // Yeni slot için uygun derslik bul
    const newSlot = slots.find((s) => s.id === moveSlotDialog.slotId);
    if (!newSlot) {
      setError("Slot bulunamadi");
      setMoveSlotDialog(null);
      return;
    }
    
    const requiredRoomType = exam.course.examSetting?.requiredRoomType ?? null;
    const availableRooms = rooms.filter((room) => {
      if (requiredRoomType && room.roomType !== requiredRoomType) {
        return false;
      }
      const occupied = exams.some(
        (item) => item.slot.id === newSlot.id && item.room.id === room.id
      );
      if (occupied) {
        return false;
      }
      return room.capacity >= exam.allocatedCount;
    });
    
    if (availableRooms.length === 0) {
      setError("Yeni slot icin uygun derslik bulunamadi");
      setMoveSlotDialog(null);
      return;
    }
    
    // İlk uygun dersliği kullan
    const targetRoom = availableRooms[0];
    
    // Tüm exam'ları yeni slot'a taşı
    const errors: string[] = [];
    for (const relatedExam of relatedExams) {
      try {
        // Her exam için aynı slot'ta mı kontrol et
        const targetSlot = relatedExam.slot.id === exam.slot.id 
          ? newSlot 
          : slots.find((s) => {
              // Follow-up slot'u bul (aynı gün, mevcut slot'un endTime'ından sonra başlayan)
              return s.dayOfWeek === newSlot.dayOfWeek && 
                     s.startTime === newSlot.endTime;
            });
        
        if (!targetSlot) {
          errors.push(`${relatedExam.slot.startTime}-${relatedExam.slot.endTime}: Uygun slot bulunamadi`);
          continue;
        }
        
        const response = await apiService.updateExam(relatedExam.id, {
          courseId: relatedExam.course.id,
          slotId: targetSlot.id,
          roomId: targetRoom.id,
          allocatedCount: relatedExam.allocatedCount,
        });
        if (response.warning) {
          errors.push(response.warning);
        }
      } catch (err) {
        const errorMessage = (err as Error).message;
        errors.push(`${relatedExam.slot.startTime}-${relatedExam.slot.endTime}: ${errorMessage}`);
      }
    }
    
    // Veritabanından güncel exam verilerini çek ve state'i güncelle
    const freshExamData = await apiService.listExams();
    setExams(freshExamData);
    setMoveSlotDialog(null);
    
    if (errors.length > 0) {
      setError(errors.slice(0, 3).join(" | "));
    }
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
    
    // Aynı sessionId'ye sahip tüm exam'ları bul (multi-slot ve multi-room exam'lar için)
    const relatedExams = exam.sessionId
      ? exams.filter((e) => e.sessionId === exam.sessionId && e.course.id === exam.course.id)
      : [exam];
    
    // Tüm exam'ları yeni dersliğe taşı
    const errors: string[] = [];
    for (const relatedExam of relatedExams) {
      try {
        const response = await apiService.updateExam(relatedExam.id, {
          courseId: relatedExam.course.id,
          slotId: relatedExam.slot.id,
          roomId: moveDialog.roomId,
          allocatedCount: relatedExam.allocatedCount,
        });
        if (response.warning) {
          errors.push(response.warning);
        }
      } catch (err) {
        const errorMessage = (err as Error).message;
        errors.push(`${relatedExam.slot.startTime}-${relatedExam.slot.endTime}: ${errorMessage}`);
      }
    }
    
    // Veritabanından güncel exam verilerini çek ve state'i güncelle
    const freshExamData = await apiService.listExams();
    setExams(freshExamData);
    setMoveDialog(null);
    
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
              {unscheduledCourses.courses.length === 0 && <p>Tum dersler yerlesmis.</p>}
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
                setMoveDialog({ examId: contextMenu.examId, roomId: "" });
                setContextMenu(null);
              }}
            >
              Başka Dersliğe Taşı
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
      </DndContext>
    </div>
  );
};
