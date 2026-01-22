import { DndContext, DragEndEvent, useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { Course, Exam, ExamSlot, Room } from "../api/types";
import { DraggableCard } from "./DraggableCard";

interface ScheduleBoardProps {
  rooms: Room[];
  slots: ExamSlot[];
  exams: Exam[];
  unscheduledCourses: Course[];
  onDropCourse: (courseId: string, slotId: string, roomId: string) => void;
  onDropExam: (examId: string, slotId: string, roomId: string) => void;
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
  unscheduledCourses,
  onDropCourse,
  onDropExam,
}: ScheduleBoardProps) => {
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) {
      return;
    }

    const [, slotId, roomId] = String(over.id).split(":");
    if (!slotId || !roomId) {
      return;
    }

    const data = active.data.current as { type: string; courseId?: string; examId?: string };
    if (data.type === "course" && data.courseId) {
      onDropCourse(data.courseId, slotId, roomId);
    }
    if (data.type === "exam" && data.examId) {
      onDropExam(data.examId, slotId, roomId);
    }
  };

  return (
    <DndContext onDragEnd={handleDragEnd}>
      <div className="schedule-wrapper">
        <div className="unscheduled">
          <h3>Atanmayan Dersler</h3>
          <div className="card-list">
            {unscheduledCourses.map((course) => (
              <DraggableCard
                key={course.id}
                id={`course:${course.id}`}
                label={`${course.code} - ${course.name}`}
                data={{ type: "course", courseId: course.id }}
              />
            ))}
            {unscheduledCourses.length === 0 && <p>Tum dersler yerlesmis.</p>}
          </div>
        </div>

        <div className="schedule-grid">
          <div className="grid-row">
            <div className="grid-header empty" />
            {rooms.map((room) => (
              <div key={room.id} className="grid-header">
                {room.name}
              </div>
            ))}
          </div>

          {slots.map((slot) => (
            <div key={slot.id} className="grid-row">
              <div className="grid-header slot">
                {slot.date} {slot.startTime}-{slot.endTime}
              </div>
              {rooms.map((room) => {
                const exam = exams.find(
                  (item) => item.slot.id === slot.id && item.room.id === room.id
                );

                return (
                  <DroppableCell
                    key={`${slot.id}-${room.id}`}
                    id={`cell:${slot.id}:${room.id}`}
                  >
                    {exam ? (
                      <DraggableCard
                        id={`exam:${exam.id}`}
                        label={`${exam.course.code} - ${exam.course.name}`}
                        data={{ type: "exam", examId: exam.id }}
                        className="exam-card"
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
      </div>
    </DndContext>
  );
};
