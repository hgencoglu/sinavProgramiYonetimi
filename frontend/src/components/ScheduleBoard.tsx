import { useDroppable } from "@dnd-kit/core";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Exam, ExamSlot, Room } from "../api/types";
import { DraggableCard } from "./DraggableCard";

interface ScheduleBoardProps {
  rooms: Room[];
  slots: ExamSlot[];
  exams: Exam[];
  allExams: Exam[]; // Tüm exam'lar (diğer dersliklerdeki exam'ları bulmak için)
  weekDays: { value: number; label: string }[];
  timeSlots: { startTime: string; endTime: string; slotIds: string[] }[];
  selectedExamId?: string | null;
  onExamSelect: (examId: string) => void;
  onExamContextMenu: (event: React.MouseEvent<HTMLDivElement>, examId: string) => void;
}

const DroppableCell = ({
  id,
  children,
}: {
  id: string;
  children?: ReactNode;
}) => {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div ref={setNodeRef} className={`cell ${isOver ? "cell-over" : ""}`}>
      {children}
    </div>
  );
};

export const ScheduleBoard = ({
  rooms,
  slots,
  exams,
  allExams,
  weekDays,
  timeSlots,
  selectedExamId,
  onExamSelect,
  onExamContextMenu,
}: ScheduleBoardProps) => {
  const [tooltipExamId, setTooltipExamId] = useState<string | null>(null);
  const hoverTimerRef = useRef<number | null>(null);

  const handleMouseEnter = (examId: string) => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
    }
    hoverTimerRef.current = window.setTimeout(() => {
      setTooltipExamId(examId);
    }, 1000);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setTooltipExamId(null);
  };

  const getOtherRooms = (exam: Exam) => {
    // Tüm exam'ları kullan (sadece filtrelenmiş olanları değil)
    // Aynı ders ve aynı slot'ta (aynı gün aynı saat) farklı dersliklerdeki exam'ları bul
    const otherRooms = allExams
      .filter((item) => {
        // Aynı ders mi?
        if (item.course.id !== exam.course.id) return false;
        // Aynı slot mu? (aynı gün aynı saat)
        if (item.slot.id !== exam.slot.id) return false;
        // Farklı derslik mi?
        if (item.room.id === exam.room.id) return false;
        return true;
      })
      .map((item) => item.room.name)
      .sort((a, b) => a.localeCompare(b, "tr"));
    
    // Eğer sessionId varsa, aynı sessionId'ye sahip exam'ları da kontrol et
    // (multi-slot exam'lar için - farklı slot'larda ama aynı session'da)
    if (exam.sessionId) {
      const sessionRooms = allExams
        .filter((item) => {
          // Aynı sessionId mi?
          if (item.sessionId !== exam.sessionId) return false;
          // Farklı derslik mi?
          if (item.room.id === exam.room.id) return false;
          // Zaten otherRooms'da var mı? (aynı slot'ta değilse ekle)
          if (item.slot.id === exam.slot.id) return false;
          return true;
        })
        .map((item) => item.room.name)
        .sort((a, b) => a.localeCompare(b, "tr"));
      
      // Birleştir ve tekrarları kaldır
      const allRooms = [...otherRooms, ...sessionRooms];
      return Array.from(new Set(allRooms)).sort((a, b) => a.localeCompare(b, "tr"));
    }
    
    return otherRooms;
  };

  return (
    <div className="schedule-grid">
      <div className="grid-row">
        <div className="grid-header empty">Saat</div>
        {weekDays.map((day) => (
          <div key={day.value} className="grid-header">
            {day.label}
          </div>
        ))}
      </div>

      {timeSlots.map((slot) => (
        <div key={`${slot.startTime}-${slot.endTime}`} className="grid-row">
          <div className="grid-header slot">
            {slot.startTime}-{slot.endTime}
          </div>
          {weekDays.map((day) => {
            const slotId = slots.find(
              (item) =>
                item.dayOfWeek === day.value &&
                item.startTime === slot.startTime &&
                item.endTime === slot.endTime
            )?.id;

            if (!slotId) {
              return (
                <div key={`${day.value}-${slot.startTime}`} className="cell empty" />
              );
            }

            // Seçili derslik için cell oluştur (filteredRooms tek derslik içeriyor)
            const room = rooms[0];
            if (!room) {
              return (
                <div key={`${day.value}-${slotId}`} className="cell empty" />
              );
            }

            const exam = exams.find(
              (item) => item.slot.id === slotId && item.room.id === room.id
            );

            return (
              <DroppableCell
                key={`${day.value}-${slotId}`}
                id={`cell:${slotId}:${room.id}`}
              >
                {exam ? (
                  <DraggableCard
                    id={`exam:${exam.id}`}
                    label={`${exam.course.departmentShortCode}-${exam.course.courseCode} - ${exam.course.name} | ${
                      exam.course.instructor
                        ? `${exam.course.instructor.firstName} ${exam.course.instructor.lastName}`
                        : "Akademisyen yok"
                    } | Toplam: ${exam.course.examSetting?.studentCount ?? 0}${
                      exam.course.examSetting
                        ? ` | ${exam.allocatedCount} öğrenci, ${exam.course.examSetting.durationMinutes} dk`
                        : ""
                    }`}
                    data={{ type: "exam", examId: exam.id }}
                    className="exam-card"
                    isSelected={selectedExamId === exam.id}
                    onClick={() => onExamSelect(exam.id)}
                    onContextMenu={(event) => onExamContextMenu(event, exam.id)}
                    onMouseEnter={() => handleMouseEnter(exam.id)}
                    onMouseLeave={handleMouseLeave}
                  >
                    {tooltipExamId === exam.id && (() => {
                      const otherRooms = getOtherRooms(exam);
                      return (
                        <div className="exam-tooltip">
                          {otherRooms.length > 0
                            ? `Diğer derslikler: ${otherRooms.join(", ")}`
                            : "Bu dersin sınavı sadece bu derslikte yapılıyor"}
                        </div>
                      );
                    })()}
                  </DraggableCard>
                ) : (
                  <div className="cell-empty">Bos</div>
                )}
              </DroppableCell>
            );
          })}
        </div>
      ))}
    </div>
  );
};
