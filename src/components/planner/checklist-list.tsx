"use client";

import { useEffect, useState } from "react";
import { GripVertical, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChecklistItem } from "@/lib/planner/types";
import { PrettyCheckbox } from "./ui";
import { tinyInputCls } from "./form";

/**
 * Checklist rows that can be reordered by dragging the grip handle (pointer
 * events, so it works with a mouse, pen or finger) or with the arrow keys while
 * the handle is focused.
 */
export function ChecklistList({
  items,
  emptyLabel,
  onToggle,
  onChangeText,
  onRemove,
  onReorder,
  className,
}: {
  items: ChecklistItem[];
  emptyLabel: string;
  onToggle: (id: string, done: boolean) => void;
  onChangeText: (id: string, text: string) => void;
  onRemove: (id: string) => void;
  onReorder: (fromId: string, toId: string) => void;
  className?: string;
}) {
  const [dragId, setDragId] = useState<string | null>(null);

  useEffect(() => {
    if (!dragId) return;

    const handleMove = (event: PointerEvent) => {
      const element = document.elementFromPoint(event.clientX, event.clientY);
      const row = element instanceof Element ? element.closest<HTMLElement>("[data-check-id]") : null;
      const targetId = row?.dataset.checkId;
      if (targetId && targetId !== dragId) onReorder(dragId, targetId);
    };
    const stop = () => setDragId(null);

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [dragId, onReorder]);

  const moveBy = (id: string, delta: number) => {
    const index = items.findIndex((item) => item.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= items.length) return;
    onReorder(id, items[target].id);
  };

  return (
    <ul className={cn("space-y-1.5", className)}>
      {items.length === 0 ? <li className="text-[11px] italic text-ink-soft/80">{emptyLabel}</li> : null}
      {items.map((item) => (
        <li
          key={item.id}
          data-check-id={item.id}
          className={cn(
            "group flex items-center gap-1.5 rounded-lg transition",
            dragId === item.id && "bg-paper-deep/70 shadow-sm",
          )}
        >
          <button
            type="button"
            aria-label={`Reorder ${item.text || "checklist item"}`}
            title="Drag to reorder, or use the arrow keys"
            className={cn(
              "shrink-0 cursor-grab touch-none rounded text-trim-deep/40 transition hover:text-trim-deep active:cursor-grabbing",
              dragId === item.id && "text-trim-deep",
            )}
            onPointerDown={(event) => {
              if (event.pointerType === "mouse" && event.button !== 0) return;
              event.preventDefault();
              setDragId(item.id);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowUp") {
                event.preventDefault();
                moveBy(item.id, -1);
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                moveBy(item.id, 1);
              }
            }}
          >
            <GripVertical className="h-3.5 w-3.5" aria-hidden />
          </button>
          <PrettyCheckbox
            checked={item.done}
            label={item.text || "Checklist item"}
            onChange={(next) => onToggle(item.id, next)}
          />
          <input
            value={item.text}
            placeholder="Write a task…"
            onChange={(event) => onChangeText(item.id, event.target.value)}
            className={cn(tinyInputCls, "border-transparent bg-transparent px-1", item.done && "text-ink-soft/70 line-through")}
          />
          <button
            type="button"
            aria-label="Remove checklist item"
            className="shrink-0 opacity-100 transition hover:text-[#7c3330] md:opacity-0 md:group-hover:opacity-100"
            onClick={() => onRemove(item.id)}
          >
            <X className="h-3 w-3" />
          </button>
        </li>
      ))}
    </ul>
  );
}
