import { CSS } from "@dnd-kit/utilities";
import { useDraggable } from "@dnd-kit/core";
import type { CSSProperties, ReactNode } from "react";

interface DraggableCardProps {
  id: string;
  label: string;
  data: Record<string, unknown>;
  className?: string;
  isSelected?: boolean;
  onClick?: () => void;
  onContextMenu?: (event: React.MouseEvent<HTMLDivElement>) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  children?: ReactNode;
}

export const DraggableCard = ({
  id,
  label,
  data,
  className,
  isSelected,
  onClick,
  onContextMenu,
  onMouseEnter,
  onMouseLeave,
  children,
}: DraggableCardProps) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id,
    data,
  });

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 1000 : "auto",
    position: isDragging ? "relative" : "relative",
  };

  // onClick için ayrı handler - drag olmadığında çalışsın
  const handleClick = (e: React.MouseEvent) => {
    // Eğer drag başladıysa click'i ignore et
    if (isDragging) {
      e.stopPropagation();
      return;
    }
    if (onClick) {
      onClick();
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`card draggable ${isDragging ? "dragging" : ""} ${className ?? ""} ${isSelected ? "selected" : ""}`}
      {...attributes}
      onClick={handleClick}
      onContextMenu={onContextMenu}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {/* Drag handle - listeners buraya uygulanıyor */}
      <div {...listeners} style={{ cursor: "grab", width: "100%", height: "100%" }}>
        {label}
        {children}
      </div>
    </div>
  );
};
