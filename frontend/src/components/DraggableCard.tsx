import { CSS } from "@dnd-kit/utilities";
import { useDraggable } from "@dnd-kit/core";
import type { CSSProperties } from "react";

interface DraggableCardProps {
  id: string;
  label: string;
  data: Record<string, unknown>;
  className?: string;
  isSelected?: boolean;
  onClick?: () => void;
  onPointerDown?: () => void;
  onContextMenu?: (event: React.MouseEvent<HTMLDivElement>) => void;
}

export const DraggableCard = ({
  id,
  label,
  data,
  className,
  isSelected,
  onClick,
  onPointerDown,
  onContextMenu,
}: DraggableCardProps) => {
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
      className={`card draggable ${className ?? ""} ${isSelected ? "selected" : ""}`}
      {...listeners}
      {...attributes}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onContextMenu={onContextMenu}
    >
      {label}
    </div>
  );
};
