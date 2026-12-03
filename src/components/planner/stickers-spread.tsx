"use client";

import { useState } from "react";
import { ImagePlus, Move, RotateCw, Sparkles, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import { getDecor, addPhoto, addSticker, pageKeysFor } from "@/lib/planner/decor";
import { compressImage } from "@/lib/planner/storage";
import { monthKeyOf, weekKeyOf } from "@/lib/planner/date";
import type { PaperStyle } from "@/lib/planner/types";
import { Spread } from "./planner-app";
import { PAPER_CLASS, PAPER_LABELS, Page, SectionTitle, StickerArt, STICKER_KINDS } from "./ui";
import { softBtn } from "./form";
import { StickerLayer } from "./sticker-layer";

export function StickersSpread() {
  const { data, today, update } = usePlanner();
  const [message, setMessage] = useState<string | null>(null);
  const pages = data ? pageKeysFor(data, monthKeyOf(today), weekKeyOf(today)) : [];
  const [pageKey, setPageKey] = useState(pages[0]?.key ?? "");
  if (!data) return null;

  const currentKey = pages.some((page) => page.key === pageKey) ? pageKey : pages[0]?.key ?? "";
  const decor = getDecor(data, currentKey);
  const paper = decor.paper ?? data.settings.paper;
  const items = [...decor.stickers.map((sticker) => ({ id: sticker.id, type: "sticker" as const, label: `${sticker.kind} sticker` })), ...decor.photos.map((photo) => ({ id: photo.id, type: "photo" as const, label: "Photo cutout" }))];

  const setPaper = (value: PaperStyle) => {
    update((draft) => ({
      ...draft,
      pages: { ...draft.pages, [currentKey]: { stickers: [], photos: [], ...(draft.pages[currentKey] ?? {}), paper: value } },
    }));
  };

  const remove = (type: "sticker" | "photo", id: string) => {
    update((draft) => ({
      ...draft,
      pages: {
        ...draft.pages,
        [currentKey]: {
          ...getDecor(draft, currentKey),
          stickers: type === "sticker" ? getDecor(draft, currentKey).stickers.filter((item) => item.id !== id) : getDecor(draft, currentKey).stickers,
          photos: type === "photo" ? getDecor(draft, currentKey).photos.filter((item) => item.id !== id) : getDecor(draft, currentKey).photos,
        },
      },
    }));
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const src = await compressImage(file);
      update((draft) => addPhoto(draft, currentKey, src));
      setMessage("Photo cutout added — drag it on the page.");
    } catch {
      setMessage("That image could not be read. Try a PNG or JPEG.");
    }
  };

  return (
    <Spread
      left={
        <Page paper="grid" decor="left" className="min-h-[680px] p-4 sm:p-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Sticker book</p>
            <h2 className="font-display text-[24px] leading-tight text-ink">Decorate the spreads</h2>
            <p className="mt-0.5 font-hand text-lg text-ink-soft">stars, clovers and pudding cups</p>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft">
              Page
              <select value={currentKey} onChange={(event) => setPageKey(event.target.value)} className="mt-1 w-full rounded-lg border border-trim/35 bg-paper px-2 py-1.5 text-xs font-medium text-ink">
                {pages.map((page) => (
                  <option key={page.key} value={page.key}>{page.label}</option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft">
              Paper
              <select value={paper} onChange={(event) => setPaper(event.target.value as PaperStyle)} className="mt-1 w-full rounded-lg border border-trim/35 bg-paper px-2 py-1.5 text-xs font-medium text-ink">
                {(Object.keys(PAPER_LABELS) as PaperStyle[]).map((option) => (
                  <option key={option} value={option}>{PAPER_LABELS[option]}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-3">
            <SectionTitle icon={Sparkles} action={<span className="text-[10px] text-ink-soft">tap to add</span>}>Sticker library</SectionTitle>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {STICKER_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-label={`Add ${kind} sticker to the page`}
                  onClick={() => update((draft) => addSticker(draft, currentKey, kind))}
                  className="flex h-16 items-center justify-center rounded-xl border border-trim/30 bg-paper/70 p-1 transition hover:-translate-y-0.5 hover:border-trim/60 hover:bg-butter/30"
                >
                  <StickerArt kind={kind} className="h-12 w-12" />
                </button>
              ))}
            </div>
          </div>

          <label className={cn(softBtn, "mt-2 w-full cursor-pointer justify-center")}>
            <ImagePlus className="h-3.5 w-3.5" aria-hidden /> Add a photo cutout
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => void upload(event.target.files?.[0])} />
          </label>

          <div className="mt-3">
            <SectionTitle icon={Move}>On this page</SectionTitle>
            <ul className="mt-1.5 space-y-1">
              {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-trim/25 bg-paper/70 px-2 py-1 text-[11px] text-ink">
                  <span className="capitalize">{item.label.replace("_", " ")}</span>
                  <button type="button" aria-label={`Remove ${item.label}`} onClick={() => remove(item.type, item.id)} className="text-ink-soft hover:text-[#7c3330]">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
              {items.length === 0 ? <li className="text-[11px] italic text-ink-soft">This page is bare — add a sticker above.</li> : null}
            </ul>
          </div>

          <div className="mt-3 rounded-xl border border-trim/30 bg-paper/70 p-2.5">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              <RotateCw className="h-3 w-3" aria-hidden /> Transform tips
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
              Select an item on the preview, then drag it. Arrow keys nudge, <span className="font-semibold">+ / −</span> resize,
              <span className="font-semibold"> [ / ]</span> rotate, and Delete removes. Uploaded photos are compressed to keep the
              browser store healthy.
            </p>
          </div>
          {message ? <p className="mt-2 text-[10px] font-semibold text-trim-deep">{message}</p> : null}

          <div className={cn("mt-auto h-14 w-14 rotate-[-6deg] rounded-sm border border-trim/30 bg-butter/60", PAPER_CLASS[paper])} aria-hidden />
        </Page>
      }
      right={
        <Page paper="grid" decor="right" className="min-h-[680px] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Cut &amp; place</p>
              <h2 className="font-display text-[24px] leading-tight text-ink">Page preview</h2>
              <p className="mt-0.5 font-hand text-lg text-ink-soft">{pages.find((page) => page.key === currentKey)?.label}</p>
            </div>
            <span className="rounded-full border border-trim/35 bg-paper/80 px-2.5 py-1 text-[10px] font-semibold text-ink-soft">
              {items.length} placed
            </span>
          </div>

          <div className={cn("paper-sheet relative mt-3 min-h-[400px] overflow-hidden rounded-xl border border-trim/35 shadow-inner", PAPER_CLASS[paper])}>
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between border-b border-trim/20 px-3 py-2">
              <span className="font-hand text-lg text-trim-deep">pudding planner</span>
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-soft">preview page</span>
            </div>
            <div className="pointer-events-none absolute inset-x-6 top-16 space-y-3 opacity-40">
              <div className="h-2 w-24 rounded-full bg-trim/40" />
              <div className="h-2 w-40 rounded-full bg-trim/25" />
              <div className="h-2 w-32 rounded-full bg-trim/25" />
            </div>
            <StickerLayer pageKey={currentKey} />
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-ink-soft">
            The same layer appears on the real monthly and weekly pages, so this preview is WYSIWYG. Nothing leaves the browser.
          </p>
          <div className="mt-3 rounded-xl border border-trim/30 bg-paper/70 p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">Where this page lives</p>
            <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
              Choose the monthly page for calendar decoration, or the weekly scrapbook page for collages beside your study blocks.
            </p>
          </div>
          <div className="mt-auto flex justify-end gap-1 pt-3">
            <StickerArt kind="star" className="h-8 w-8 rotate-12" />
            <StickerArt kind="clover" className="h-8 w-8 -rotate-6" />
            <StickerArt kind="heart" className="h-8 w-8 rotate-3" />
          </div>
        </Page>
      }
    />
  );
}
