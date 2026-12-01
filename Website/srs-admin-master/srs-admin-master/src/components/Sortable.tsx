import type { CSSProperties, ReactNode } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@/components/dndModifiers";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { HolderOutlined } from "@ant-design/icons";

type Id = string | number;

/**
 * Drag-and-drop ordering (mouse, touch and keyboard: focus the handle, Space, arrows, Space).
 * `onMove(from, to)` is called with indexes; use it with Form.List `move` or arrayMove.
 */
export function SortableArea({ ids, onMove, children, grid = false }: { ids: Id[]; onMove: (from: number, to: number) => void; children: ReactNode; grid?: boolean }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = ids.indexOf(e.active.id);
    const to = ids.indexOf(e.over.id);
    if (from >= 0 && to >= 0) onMove(from, to);
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} modifiers={grid ? [] : [restrictToVerticalAxis]}>
      <SortableContext items={ids} strategy={grid ? rectSortingStrategy : verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** One draggable row. Render `handle` wherever the grip should be. */
export function SortableItem({ id, children, style }: { id: Id; children: (handle: ReactNode) => ReactNode; style?: CSSProperties }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = (
    <span
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label="Drag to reorder"
      style={{ cursor: "grab", padding: "4px 6px", color: "#999", touchAction: "none", display: "inline-flex" }}
    >
      <HolderOutlined />
    </span>
  );
  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        transform: CSS.Translate.toString(transform),
        transition,
        position: "relative",
        zIndex: isDragging ? 10 : undefined,
        opacity: isDragging ? 0.85 : 1,
      }}
    >
      {children(handle)}
    </div>
  );
}

export { arrayMove };
