import { CSS } from "@dnd-kit/utilities";
import { useDraggable } from "@dnd-kit/core";
import type { CSSProperties } from "react";

interface DraggableCardProps {
  id: string;
  label: string;
  data: Record<string, unknown>;
  className?: string;
}

export const DraggableCard = ({ id, label, data, className }: DraggableCardProps) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id,
    data,
  });

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`card draggable ${className ?? ""}`}
      {...listeners}
      {...attributes}
    >
      {label}
    </div>
  );
};
