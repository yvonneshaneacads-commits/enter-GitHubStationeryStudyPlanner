import { makeId } from "./storage.ts";
import type { PageDecor, PlannerData, StickerKind } from "./types.ts";
import { STICKER_DEFAULTS } from "./sticker-defaults.ts";

export function getDecor(data: PlannerData, pageKey: string): PageDecor {
  return data.pages[pageKey] ?? { stickers: [], photos: [] };
}

export function withPage(data: PlannerData, pageKey: string, decorate: (page: PageDecor) => PageDecor): PlannerData {
  const current = getDecor(data, pageKey);
  return {
    ...data,
    pages: { ...data.pages, [pageKey]: decorate({ stickers: [], photos: [], ...current }) },
  };
}

export function addSticker(data: PlannerData, pageKey: string, kind: StickerKind): PlannerData {
  const page = getDecor(data, pageKey);
  const base = STICKER_DEFAULTS[kind] ?? 48;
  const index = page.stickers.length + page.photos.length;
  return withPage(data, pageKey, (current) => ({
    ...current,
    stickers: [
      ...current.stickers,
      {
        id: makeId("sticker"),
        kind,
        x: 22 + ((index * 11) % 52),
        y: 20 + ((index * 9) % 46),
        size: base,
        rotation: (index % 5) * 6 - 12,
        z: index + 1,
      },
    ],
  }));
}

export function addPhoto(data: PlannerData, pageKey: string, src: string): PlannerData {
  const page = getDecor(data, pageKey);
  const index = page.stickers.length + page.photos.length;
  return withPage(data, pageKey, (current) => ({
    ...current,
    photos: [
      ...current.photos,
      {
        id: makeId("photo"),
        src,
        x: 28 + ((index * 13) % 40),
        y: 26 + ((index * 7) % 36),
        size: 120,
        rotation: (index % 4) * 4 - 6,
        z: index + 2,
      },
    ],
  }));
}

export function pageLabel(pageKey: string): string {
  const [kind, key] = pageKey.split(":");
  if (kind === "monthly") return `Monthly · ${key}`;
  if (kind === "weekly") return `Weekly scrapbook · ${key}`;
  return pageKey;
}

export function pageKeysFor(data: PlannerData, month: string, week: string): { key: string; label: string }[] {
  return [
    { key: `monthly:${month}`, label: "Monthly page" },
    { key: `weekly:${week}`, label: "Weekly scrapbook page" },
  ];
}
