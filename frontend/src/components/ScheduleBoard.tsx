import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { Course, Exam, ExamSlot, Room } from "../api/types";
import { DraggableCard } from "./DraggableCard";

interface ScheduleBoardProps {
  rooms: Room[];
  slots: ExamSlot[];
  exams: Exam[];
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
  weekDays,
  timeSlots,
  selectedExamId,
  onExamSelect,
  onExamContextMenu,
}: ScheduleBoardProps) => {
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
                    label={`${exam.course.code} - ${exam.course.name} | ${
                      exam.course.instructor
                        ? `${exam.course.instructor.firstName} ${exam.course.instructor.lastName}`
                        : "Akademisyen yok"
                    }${
                      exam.course.examSetting
                        ? ` | ${exam.allocatedCount} öğrenci, ${exam.course.examSetting.durationMinutes} dk`
                        : ""
                    }`}
                    data={{ type: "exam", examId: exam.id }}
                    className="exam-card"
                    isSelected={selectedExamId === exam.id}
                    onClick={() => onExamSelect(exam.id)}
                    onContextMenu={(event) => onExamContextMenu(event, exam.id)}
                  />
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
