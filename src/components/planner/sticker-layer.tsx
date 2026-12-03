"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ArrowUpToLine, ImagePlus, Minus, Plus, RotateCcw, RotateCw, Sparkles, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import { addPhoto, addSticker, getDecor, pageLabel } from "@/lib/planner/decor";
import { compressImage } from "@/lib/planner/storage";
import type { PageDecor, Photo, Sticker } from "@/lib/planner/types";
import { STICKER_KINDS, StickerArt } from "./ui";

type Selected = { type: "sticker" | "photo"; id: string } | null;
type Dragging = { type: "sticker" | "photo"; id: string; dx: number; dy: number; width: number; height: number; baseX: number; baseY: number };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function StickerLayer({
  pageKey,
  editable = true,
  className,
}: {
  pageKey: string;
  editable?: boolean;
  className?: string;
}) {
  const { data, update } = usePlanner();
  const [selected, setSelected] = useState<Selected>(null);
  const [dragging, setDragging] = useState<Dragging | null>(null);
  const draggingRef = useRef<Dragging | null>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const start = useRef({ x: 0, y: 0 });
  if (!data) return null;
  const page = getDecor(data, pageKey);

  const patch = (type: "sticker" | "photo", id: string, values: Partial<Sticker> | Partial<Photo>) => {
    update((draft) => ({
      ...draft,
      pages: {
        ...draft.pages,
        [pageKey]: applyPatch(draft.pages[pageKey], type, id, values),
      },
    }));
  };

  const remove = (type: "sticker" | "photo", id: string) => {
    update((draft) => {
      const current = getDecor(draft, pageKey);
      return {
        ...draft,
        pages: {
          ...draft.pages,
          [pageKey]: {
            ...current,
            stickers: type === "sticker" ? current.stickers.filter((item) => item.id !== id) : current.stickers,
            photos: type === "photo" ? current.photos.filter((item) => item.id !== id) : current.photos,
          },
        },
      };
    });
    setSelected(null);
  };

  const bringToFront = (type: "sticker" | "photo", id: string, z: number) => {
    const top = Math.max(0, ...page.stickers.map((item) => item.z), ...page.photos.map((item) => item.z)) + 1;
    patch(type, id, { z: Math.max(top, z + 1) });
  };

  const handleKey = (event: React.KeyboardEvent, type: "sticker" | "photo", item: Sticker | Photo) => {
    if (!editable) return;
    const step = event.shiftKey ? 2.5 : 0.5;
    const resize = event.shiftKey ? 8 : 4;
    const rotate = event.shiftKey ? 5 : 3;
    if (event.key === "ArrowLeft") { event.preventDefault(); patch(type, item.id, { x: clamp(item.x - step, 0, 96) }); }
    else if (event.key === "ArrowRight") { event.preventDefault(); patch(type, item.id, { x: clamp(item.x + step, 0, 96) }); }
    else if (event.key === "ArrowUp") { event.preventDefault(); patch(type, item.id, { y: clamp(item.y - step, 0, 96) }); }
    else if (event.key === "ArrowDown") { event.preventDefault(); patch(type, item.id, { y: clamp(item.y + step, 0, 96) }); }
    else if (event.key === "+" || event.key === "=") { event.preventDefault(); patch(type, item.id, { size: clamp(item.size + resize, 24, 320) }); }
    else if (event.key === "-") { event.preventDefault(); patch(type, item.id, { size: clamp(item.size - resize, 24, 320) }); }
    else if (event.key === "[") { event.preventDefault(); patch(type, item.id, { rotation: item.rotation - rotate }); }
    else if (event.key === "]") { event.preventDefault(); patch(type, item.id, { rotation: item.rotation + rotate }); }
    else if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); remove(type, item.id); }
    else if (event.key === "Escape") setSelected(null);
  };

  const begin = (
    event: ReactPointerEvent<HTMLDivElement>,
    type: "sticker" | "photo",
    item: Sticker | Photo,
  ) => {
    if (!editable) return;
    event.stopPropagation();
    setSelected({ type, id: item.id });
    const bounds = layerRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width === 0 || bounds.height === 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, y: event.clientY };
    const next: Dragging = {
      type,
      id: item.id,
      dx: 0,
      dy: 0,
      width: bounds.width,
      height: bounds.height,
      baseX: item.x,
      baseY: item.y,
    };
    draggingRef.current = next;
    setDragging(next);
  };

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = draggingRef.current;
    if (!active) return;
    const next: Dragging = {
      ...active,
      dx: ((event.clientX - start.current.x) / active.width) * 100,
      dy: ((event.clientY - start.current.y) / active.height) * 100,
    };
    draggingRef.current = next;
    setDragging(next);
  };

  const finish = (event?: ReactPointerEvent<HTMLDivElement>) => {
    const active = draggingRef.current;
    if (!active) return;
    if (event && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (Math.abs(active.dx) > 0.2 || Math.abs(active.dy) > 0.2) {
      patch(active.type, active.id, {
        x: clamp(active.baseX + active.dx, 0, 96),
        y: clamp(active.baseY + active.dy, 0, 96),
      });
    }
    draggingRef.current = null;
    setDragging(null);
  };

  const renderItem = (type: "sticker" | "photo", item: Sticker | Photo) => {
    const active = selected?.type === type && selected.id === item.id;
    const live = dragging && dragging.type === type && dragging.id === item.id ? dragging : null;
    const x = clamp(item.x + (live?.dx ?? 0), 0, 96);
    const y = clamp(item.y + (live?.dy ?? 0), 0, 96);
    return (
      <div
        key={`${type}-${item.id}`}
        role="group"
        tabIndex={editable ? 0 : -1}
        aria-label={type === "sticker" ? "Placed sticker. Arrow keys move it, plus and minus resize, brackets rotate, delete removes." : "Placed photo. Arrow keys move it, plus and minus resize, brackets rotate, delete removes."}
        onKeyDown={(event) => handleKey(event, type, item)}
        onFocus={() => editable && setSelected({ type, id: item.id })}
        onPointerDown={(event) => begin(event, type, item)}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        className={cn(
          "absolute touch-none select-none",
          editable ? "pointer-events-auto cursor-grab active:cursor-grabbing" : "pointer-events-none",
          active && "outline outline-2 outline-offset-2 outline-trim-deep/70",
        )}
        style={{
          left: `${x}%`,
          top: `${y}%`,
          width: item.size,
          height: type === "photo" ? item.size * 0.78 : item.size,
          transform: `rotate(${item.rotation}deg)`,
          zIndex: item.z,
        }}
      >
        {type === "sticker" ? (
          <StickerArt kind={(item as Sticker).kind} className="h-full w-full drop-shadow-[0_3px_5px_rgba(92,73,56,0.18)]" />
        ) : (
          <img
            src={(item as Photo).src}
            alt="Placed photo cutout"
            draggable={false}
            className="h-full w-full rounded-[6px] border-4 border-white object-cover shadow-[0_6px_14px_-6px_rgba(92,73,56,0.55)]"
          />
        )}
        {active && editable ? (
          <div
            className={cn("absolute left-0 flex items-center gap-0.5 rounded-full border border-trim/50 bg-paper/95 px-1 py-1 shadow-md", item.y < 16 ? "top-full mt-2" : "-top-11")}
            onPointerDown={(event) => event.stopPropagation()}
            role="toolbar"
            aria-label="Sticker controls"
          >
            <ToolButton label="Rotate left" onClick={() => patch(type, item.id, { rotation: item.rotation - 5 })}><RotateCcw className="h-3.5 w-3.5" /></ToolButton>
            <ToolButton label="Rotate right" onClick={() => patch(type, item.id, { rotation: item.rotation + 5 })}><RotateCw className="h-3.5 w-3.5" /></ToolButton>
            <ToolButton label="Smaller" onClick={() => patch(type, item.id, { size: clamp(item.size - 4, 24, 320) })}><Minus className="h-3.5 w-3.5" /></ToolButton>
            <ToolButton label="Bigger" onClick={() => patch(type, item.id, { size: clamp(item.size + 4, 24, 320) })}><Plus className="h-3.5 w-3.5" /></ToolButton>
            <ToolButton label="Bring to front" onClick={() => bringToFront(type, item.id, item.z)}><ArrowUpToLine className="h-3.5 w-3.5" /></ToolButton>
            <ToolButton label="Remove" onClick={() => remove(type, item.id)}><Trash2 className="h-3.5 w-3.5" /></ToolButton>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div ref={layerRef} className={cn("pointer-events-none absolute inset-0 z-20 overflow-visible", className)} aria-label="Sticker and photo layer">
      {page.stickers.map((item) => renderItem("sticker", item))}
      {page.photos.map((item) => renderItem("photo", item))}
    </div>
  );
}

function applyPatch(page: PageDecor | undefined, type: "sticker" | "photo", id: string, values: Partial<Sticker> | Partial<Photo>): PageDecor {
  const base: PageDecor = page ?? { stickers: [], photos: [] };
  const base2 = { stickers: [], photos: [], ...base };
  return type === "sticker"
    ? { ...base2, stickers: base2.stickers.map((item) => (item.id === id ? { ...item, ...(values as Partial<Sticker>) } : item)) }
    : { ...base2, photos: base2.photos.map((item) => (item.id === id ? { ...item, ...(values as Partial<Photo>) } : item)) };
}

function ToolButton({ children, label, onClick }: { children: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-soft transition hover:bg-butter/60 hover:text-ink"
    >
      {children}
    </button>
  );
}

export function StickerDock({ pageKey, className }: { pageKey: string; className?: string }) {
  const { data, update } = usePlanner();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!data) return null;

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const src = await compressImage(file);
      update((draft) => addPhoto(draft, pageKey, src));
      setMessage("Photo added — drag to place it.");
    } catch {
      setMessage("That image could not be read. Try a PNG or JPEG.");
    }
  };

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full border border-trim/50 bg-paper/90 px-3 py-1.5 text-[11px] font-semibold text-ink shadow-sm transition hover:bg-butter/50"
      >
        <Sparkles className="h-3.5 w-3.5 text-trim-deep" aria-hidden />
        Sticker dock
      </button>
      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-[268px] rounded-2xl border border-trim/40 bg-paper p-3 shadow-book">
          <div className="flex items-center justify-between">
            <p className="font-display text-xs font-semibold uppercase tracking-wide text-ink-soft">{pageLabel(pageKey)}</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close sticker dock" className="rounded-full p-1 text-ink-soft hover:bg-butter/50">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {STICKER_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-label={`Add ${kind} sticker`}
                onClick={() => update((draft) => addSticker(draft, pageKey, kind))}
                className="flex h-12 items-center justify-center rounded-xl border border-trim/30 bg-paper-deep/60 p-1 transition hover:-translate-y-0.5 hover:border-trim/60 hover:bg-butter/40"
              >
                <StickerArt kind={kind} className="h-9 w-9" />
              </button>
            ))}
          </div>
          <label className="mt-2 flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-trim/50 bg-paper-deep/40 px-2 py-2 text-[11px] font-semibold text-ink-soft transition hover:bg-butter/30">
            <ImagePlus className="h-3.5 w-3.5" aria-hidden />
            Add a photo cutout
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => onUpload(event.target.files?.[0])} />
          </label>
          <p className="mt-2 text-[10px] leading-snug text-ink-soft">
            Drag stickers or use arrow keys. Photos are compressed before they are saved in this browser.
          </p>
          {message ? <p className="mt-1 text-[10px] font-semibold text-trim-deep">{message}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
