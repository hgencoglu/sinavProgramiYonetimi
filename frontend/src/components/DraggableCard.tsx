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

  // Drag için listeners'ı kullan, ama onClick ve onPointerDown'ı da destekle
  // onClick sadece drag olmadığında çalışsın
  const handleClick = (e: React.MouseEvent) => {
    if (!isDragging && onClick) {
      onClick();
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (onPointerDown) {
      onPointerDown();
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`card draggable ${className ?? ""} ${isSelected ? "selected" : ""}`}
      {...attributes}
      {...listeners}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onContextMenu={onContextMenu}
    >
      {label}
    </div>
  );
};
