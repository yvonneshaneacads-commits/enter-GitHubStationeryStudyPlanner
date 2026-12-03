"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Grid2X2,
  ImagePlus,
  LayoutGrid,
  Link2,
  List,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import { formatShort, todayIso, weekDays, weekKeyOf, weekStart } from "@/lib/planner/date";
import { compressImage, makeId } from "@/lib/planner/storage";
import { displayHost, normaliseUrl } from "@/lib/planner/links";
import type { CardFrame, HubCard, HubGroup, LinkItem, Pastel, Platform, StatusPill } from "@/lib/planner/types";
import { Spread } from "./planner-app";
import {
  ACCENTS,
  EmptyNote,
  Page,
  PLATFORM_META,
  SectionTitle,
  StickerArt,
} from "./ui";
import { Field, FormDialog, InlineError, inputCls, primaryBtn, softBtn, tinyInputCls, dangerBtn } from "./form";

const FRAMES: { value: CardFrame; label: string }[] = [
  { value: "polaroid", label: "Polaroid" },
  { value: "phone", label: "Mini phone" },
  { value: "sticky", label: "Sticky note" },
  { value: "washi", label: "Washi badge" },
  { value: "clean", label: "Clean thumbnail" },
];

const PLATFORMS = Object.keys(PLATFORM_META) as Platform[];

export function HubSpread() {
  const { data, update } = usePlanner();
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [cardDialog, setCardDialog] = useState<{ open: boolean; card?: HubCard }>({ open: false });
  const [groupDialog, setGroupDialog] = useState<{ open: boolean; group?: HubGroup }>({ open: false });
  const [statusDialog, setStatusDialog] = useState<{ open: boolean; status?: StatusPill }>({ open: false });
  const [pinCard, setPinCard] = useState<HubCard | null>(null);

  const groups = useMemo(
    () => (data ? [...data.groups].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)) : []),
    [data],
  );
  const statuses = useMemo(
    () => (data ? [...data.statuses].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)) : []),
    [data],
  );

  if (!data) return null;

  const cards = [...data.cards]
    .filter((card) => (groupFilter === "all" ? true : card.groupId === groupFilter))
    .filter((card) => (statusFilter === "all" ? true : card.statusId === statusFilter))
    .filter((card) => {
      if (!search.trim()) return true;
      const term = search.trim().toLowerCase();
      return (
        card.title.toLowerCase().includes(term) ||
        (card.description ?? "").toLowerCase().includes(term) ||
        card.links.some((link) => link.label.toLowerCase().includes(term) || link.url.toLowerCase().includes(term))
      );
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

  const moveGroup = (group: HubGroup, direction: -1 | 1) => {
    const ordered = [...groups];
    const index = ordered.findIndex((item) => item.id === group.id);
    const swap = index + direction;
    if (swap < 0 || swap >= ordered.length) return;
    [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]];
    update((draft) => ({ ...draft, groups: ordered.map((item, position) => ({ ...item, order: position })) }));
  };

  const deleteGroup = (group: HubGroup) => {
    const used = data.cards.some((card) => card.groupId === group.id);
    if (used) {
      toast.error("Move or delete that group's cards before removing the group.");
      return;
    }
    update((draft) => ({ ...draft, groups: draft.groups.filter((item) => item.id !== group.id) }));
    if (groupFilter === group.id) setGroupFilter("all");
    toast.success("Group removed.");
  };

  const deleteStatus = (status: StatusPill) => {
    const used = data.cards.some((card) => card.statusId === status.id);
    if (used) {
      toast.error("Reassign the cards using that status first.");
      return;
    }
    update((draft) => ({ ...draft, statuses: draft.statuses.filter((item) => item.id !== status.id) }));
    if (statusFilter === status.id) setStatusFilter("all");
    toast.success("Status removed.");
  };

  return (
    <>
      <Spread
        left={
          <Page paper="grid" decor="left" className="min-h-[760px] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Resource hub</p>
                <h2 className="font-display text-[24px] leading-tight text-ink">Groups &amp; filters</h2>
                <p className="mt-0.5 font-hand text-lg text-ink-soft">{data.cards.length} bundles of links</p>
              </div>
              <button type="button" className={primaryBtn} onClick={() => setGroupDialog({ open: true })}>
                <Plus className="h-3.5 w-3.5" aria-hidden /> Group
              </button>
            </div>

            <label className="mt-3 flex items-center gap-2 rounded-xl border border-trim/35 bg-paper px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-trim-deep" aria-hidden />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search cards, groups, links…"
                aria-label="Search cards"
                className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-ink-soft/60"
              />
              {search ? (
                <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
                  <X className="h-3.5 w-3.5 text-ink-soft" />
                </button>
              ) : null}
            </label>

            <div className="mt-3 space-y-1.5">
              <button
                type="button"
                onClick={() => setGroupFilter("all")}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition",
                  groupFilter === "all" ? "border-trim-deep bg-butter/45 text-ink" : "border-trim/30 bg-paper/70 text-ink-soft hover:bg-butter/25",
                )}
              >
                <span className="flex items-center gap-1.5"><LayoutGrid className="h-3.5 w-3.5" aria-hidden /> All cards</span>
                <span className="text-[10px] font-bold">{data.cards.length}</span>
              </button>
              {groups.map((group) => {
                const count = data.cards.filter((card) => card.groupId === group.id).length;
                return (
                  <div
                    key={group.id}
                    className={cn(
                      "group/row flex items-center gap-1 rounded-xl border px-1.5 py-1.5 transition",
                      groupFilter === group.id ? "border-trim-deep bg-butter/35" : "border-trim/30 bg-paper/70",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setGroupFilter(group.id)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-semibold text-ink"
                    >
                      <span className={cn("h-3 w-3 shrink-0 rounded-full border border-white/70", ACCENTS[group.color].swatch)} />
                      <span className="truncate">{group.name}</span>
                      <span className="text-[10px] font-bold text-ink-soft">{count}</span>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition md:opacity-0 md:group-hover/row:opacity-100 md:focus-within:opacity-100">
                      <button type="button" aria-label={`Move ${group.name} up`} onClick={() => moveGroup(group, -1)} className="rounded p-1.5 text-ink-soft hover:bg-paper">
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button type="button" aria-label={`Move ${group.name} down`} onClick={() => moveGroup(group, 1)} className="rounded p-1.5 text-ink-soft hover:bg-paper">
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button type="button" aria-label={`Edit ${group.name}`} onClick={() => setGroupDialog({ open: true, group })} className="rounded p-1.5 text-ink-soft hover:bg-paper">
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button type="button" aria-label={`Delete ${group.name}`} onClick={() => deleteGroup(group)} className="rounded p-1 text-ink-soft hover:bg-strawberry/50">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4">
              <SectionTitle
                action={<button type="button" className="text-[10px] font-bold text-trim-deep" onClick={() => setStatusDialog({ open: true })}>+ Status</button>}
              >
                Status pills
              </SectionTitle>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[10px] font-semibold transition",
                    statusFilter === "all" ? "border-trim-deep bg-paper text-ink" : "border-trim/35 bg-paper/60 text-ink-soft hover:bg-butter/30",
                  )}
                >
                  Any status
                </button>
                {statuses.map((status) => (
                  <span key={status.id} className="group/status inline-flex items-center overflow-hidden rounded-full border border-trim/30">
                    <button
                      type="button"
                      onClick={() => setStatusFilter(status.id)}
                      className={cn(
                        "px-2.5 py-1 text-[10px] font-semibold transition",
                        statusFilter === status.id ? "bg-paper text-ink" : "bg-paper/50 text-ink-soft hover:bg-butter/30",
                      )}
                    >
                      <span className={cn("mr-1 inline-block h-2 w-2 rounded-full align-middle", ACCENTS[status.color].swatch)} />
                      {status.name}
                    </button>
                    <button type="button" aria-label={`Edit ${status.name}`} onClick={() => setStatusDialog({ open: true, status })} className="px-1 text-ink-soft opacity-100 transition md:opacity-0 md:group-hover/status:opacity-100">
                      <Pencil className="h-2.5 w-2.5" />
                    </button>
                    <button type="button" aria-label={`Delete ${status.name}`} onClick={() => deleteStatus(status)} className="pr-1 text-ink-soft opacity-100 transition md:opacity-0 md:group-hover/status:opacity-100">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-trim/35 bg-paper/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">How cards work</p>
              <ul className="mt-1 list-inside list-disc space-y-1 text-[10px] leading-relaxed text-ink-soft">
                <li>One card can hold as many labelled links as you need — LMS, Notion, flashcards, repo, live app.</li>
                <li>Groups are yours: rename, recolour and reorder them at any time.</li>
                <li>Pin a card to a week so its links sit beside your study blocks.</li>
                <li>Card images are compressed before they are stored in this browser.</li>
              </ul>
            </div>

            <p className="mt-auto pt-4 text-[10px] text-ink-soft">
              Showing {cards.length} of {data.cards.length} cards{groupFilter !== "all" ? ` in ${groups.find((group) => group.id === groupFilter)?.name ?? "group"}` : ""}.
            </p>
          </Page>
        }
        right={
          <Page paper="grid" decor="right" className="min-h-[760px] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Multi-link cards</p>
                <h2 className="font-display text-[24px] leading-tight text-ink">
                  {groupFilter === "all" ? "Everything you keep opening" : groups.find((group) => group.id === groupFilter)?.name}
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex overflow-hidden rounded-full border border-trim/40">
                  <button type="button" onClick={() => setView("grid")} aria-label="Grid view" aria-pressed={view === "grid"} className={cn("px-2 py-1", view === "grid" ? "bg-butter/60 text-ink" : "bg-paper text-ink-soft")}>
                    <Grid2X2 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => setView("list")} aria-label="List view" aria-pressed={view === "list"} className={cn("px-2 py-1", view === "list" ? "bg-butter/60 text-ink" : "bg-paper text-ink-soft")}>
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button type="button" className={primaryBtn} onClick={() => setCardDialog({ open: true })}>
                  <Plus className="h-3.5 w-3.5" aria-hidden /> Card
                </button>
              </div>
            </div>

            {cards.length === 0 ? (
              <EmptyNote className="mt-6">
                No cards match. Create one, or clear the search and filters.
              </EmptyNote>
            ) : (
              <div className={cn("mt-3", view === "grid" ? "grid gap-2.5 sm:grid-cols-2" : "space-y-2")}>
                {cards.map((card) => (
                  <HubCardView
                    key={card.id}
                    card={card}
                    compact={view === "list"}
                    group={data.groups.find((group) => group.id === card.groupId)}
                    status={data.statuses.find((status) => status.id === card.statusId)}
                    courseName={data.courses.find((course) => course.id === card.courseId)?.name}
                    onEdit={() => setCardDialog({ open: true, card })}
                    onPin={() => setPinCard(card)}
                  />
                ))}
              </div>
            )}
          </Page>
        }
      />

      {cardDialog.open ? (
        <CardDialog
          key={cardDialog.card?.id ?? "new-card"}
          open={cardDialog.open}
          card={cardDialog.card}
          onOpenChange={(open) => setCardDialog({ open, card: open ? cardDialog.card : undefined })}
        />
      ) : null}
      {groupDialog.open ? (
        <GroupDialog
          key={groupDialog.group?.id ?? "new-group"}
          open={groupDialog.open}
          group={groupDialog.group}
          onOpenChange={(open) => setGroupDialog({ open, group: open ? groupDialog.group : undefined })}
        />
      ) : null}
      {statusDialog.open ? (
        <StatusDialog
          key={statusDialog.status?.id ?? "new-status"}
          open={statusDialog.open}
          status={statusDialog.status}
          onOpenChange={(open) => setStatusDialog({ open, status: open ? statusDialog.status : undefined })}
        />
      ) : null}
      {pinCard ? <PinDialog card={pinCard} onClose={() => setPinCard(null)} /> : null}
    </>
  );
}

function HubCardView({
  card,
  compact,
  group,
  status,
  courseName,
  onEdit,
  onPin,
}: {
  card: HubCard;
  compact: boolean;
  group?: HubGroup;
  status?: StatusPill;
  courseName?: string;
  onEdit: () => void;
  onPin: () => void;
}) {
  const accent = group?.color ?? "matcha";
  return (
    <article
      className={cn(
        "group relative rounded-xl border border-trim/35 bg-paper shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
        compact ? "flex items-start gap-2 p-2" : "p-2",
      )}
    >
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-lg",
          compact ? "h-16 w-16" : "mb-2 h-24 w-full",
          card.frame === "polaroid" && "border-4 border-white shadow-sm",
          card.frame === "phone" && "border-[5px] border-[#3f342a] bg-[#3f342a]",
          card.frame === "sticky" && "rotate-[-1deg]",
          card.frame === "washi" && "border-2 border-white/80",
        )}
      >
        {card.image ? (
          <img src={card.image} alt={`${card.title} cover`} className="h-full w-full object-cover" />
        ) : (
          <div className={cn("flex h-full w-full items-center justify-center", ACCENTS[accent].soft)}>
            <StickerArt kind={card.frame === "phone" ? "bubble" : card.frame === "sticky" ? "star" : "pudding"} className="h-14 w-14 opacity-90" />
          </div>
        )}
        {card.frame === "washi" ? <span className="washi-tape absolute -left-1 top-1 h-3 w-8 rotate-[-20deg] bg-butter/80" aria-hidden /> : null}
        {card.frame === "phone" ? <span className="absolute left-1/2 top-1 h-1 w-6 -translate-x-1/2 rounded-full bg-black/40" aria-hidden /> : null}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-1">
          <h3 className="min-w-0 flex-1 truncate font-display text-[13px] leading-tight text-ink">{card.title}</h3>
          <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
            <button type="button" aria-label={`Pin ${card.title}`} onClick={onPin} className="rounded p-1.5 text-ink-soft hover:bg-butter/50">
              <Pin className="h-3 w-3" />
            </button>
            <button type="button" aria-label={`Edit ${card.title}`} onClick={onEdit} className="rounded p-1.5 text-ink-soft hover:bg-butter/50">
              <Pencil className="h-3 w-3" />
            </button>
          </div>
        </div>
        {card.description && !compact ? <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-ink-soft">{card.description}</p> : null}
        <div className="mt-1 flex flex-wrap items-center gap-1">
          {group ? (
            <span className={cn("rounded-full border px-1.5 py-0.5 text-[9px] font-semibold", ACCENTS[group.color].chip)}>{group.name}</span>
          ) : null}
          {status ? (
            <span className={cn("rounded-full border px-1.5 py-0.5 text-[9px] font-semibold", ACCENTS[status.color].chip)}>{status.name}</span>
          ) : null}
          {courseName ? <span className="text-[9px] text-ink-soft">bound to {courseName}</span> : null}
        </div>
        <ul className={cn("mt-1.5 flex flex-wrap gap-1", compact && "mt-1")}>
          {card.links.map((link) => {
            const href = normaliseUrl(link.url);
            const meta = PLATFORM_META[link.platform] ?? PLATFORM_META.custom;
            const Icon = meta.icon;
            if (!href) {
              return (
                <span key={link.id} className="inline-flex items-center gap-1 rounded-full border border-[#e0a5a0] bg-strawberry/30 px-1.5 py-0.5 text-[9px] text-[#7c3330]" title="This link needs a valid http(s) URL">
                  {link.label || "Invalid link"}
                </span>
              );
            }
            return (
              <li key={link.id}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`${link.label} · ${displayHost(link.url)}`}
                  className="inline-flex items-center gap-1 rounded-full border border-trim/40 bg-paper-deep/60 px-1.5 py-0.5 text-[9px] font-semibold text-ink transition hover:border-trim-deep hover:bg-butter/50"
                >
                  <Icon className="h-2.5 w-2.5" aria-hidden />
                  {link.label || meta.label}
                  <ExternalLink className="h-2 w-2 opacity-50" aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
}

function PinDialog({ card, onClose }: { card: HubCard; onClose: () => void }) {
  const { update } = usePlanner();
  const [weekDate, setWeekDate] = useState(weekStart(todayIso()));
  const [day, setDay] = useState("");
  const [linkId, setLinkId] = useState("");
  const days = weekDays(weekDate);

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Pin “${card.title}”`}
      description="Pinned cards sit on the weekly scrapbook page and, if you pick a day, on that day's row."
      footer={
        <>
          <button type="button" className={softBtn} onClick={onClose}>Cancel</button>
          <button
            type="button"
            className={primaryBtn}
            onClick={() => {
              update((draft) => ({
                ...draft,
                pins: [
                  ...draft.pins,
                  { id: makeId("pin"), cardId: card.id, linkId: linkId || undefined, pageKey: `weekly:${weekKeyOf(weekDate)}`, ...(day ? { day } : {}) },
                ],
              }));
              toast.success("Card pinned to the weekly spread.");
              onClose();
            }}
          >
            Pin card
          </button>
        </>
      }
    >
      <Field label="Week of">
        <input type="date" className={inputCls} value={weekDate} onChange={(event) => setWeekDate(weekStart(event.target.value || todayIso()))} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Specific day (optional)">
          <select className={inputCls} value={day} onChange={(event) => setDay(event.target.value)}>
            <option value="">Whole week</option>
            {days.map((date) => (
              <option key={date} value={date}>{formatShort(date)} · {new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { weekday: "long" })}</option>
            ))}
          </select>
        </Field>
        <Field label="Single link (optional)">
          <select className={inputCls} value={linkId} onChange={(event) => setLinkId(event.target.value)}>
            <option value="">Whole card</option>
            {card.links.map((link) => (
              <option key={link.id} value={link.id}>{link.label || PLATFORM_META[link.platform]?.label || "Link"}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-2">
        <p className="text-[10px] text-ink-soft">Pinning to:</p>
        <p className="text-xs font-semibold text-ink">Week {weekKeyOf(weekDate)}{day ? ` · ${formatShort(day)}` : " · whole week"}</p>
        {day ? (
          <p className="mt-1 text-[10px] text-ink-soft">The card appears in that day&apos;s row and on the scrapbook page.</p>
        ) : null}
      </div>
    </FormDialog>
  );
}

function GroupDialog({
  open,
  group,
  onOpenChange,
}: {
  open: boolean;
  group?: HubGroup;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, update } = usePlanner();
  const [name, setName] = useState(group?.name ?? "");
  const [color, setColor] = useState<Pastel>(group?.color ?? "matcha");
  if (!data) return null;

  const save = () => {
    if (!name.trim()) return;
    if (group) {
      update((draft) => ({ ...draft, groups: draft.groups.map((item) => (item.id === group.id ? { ...item, name: name.trim(), color } : item)) }));
    } else {
      const order = data.groups.reduce((max, item) => Math.max(max, item.order), -1) + 1;
      update((draft) => ({ ...draft, groups: [...draft.groups, { id: makeId("group"), name: name.trim(), color, order }] }));
    }
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={group ? "Edit group" : "New group"}
      description="Groups keep school, built apps, systems and anything else apart."
      footer={
        <>
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={save} disabled={!name.trim()}>{group ? "Save" : "Create group"}</button>
        </>
      }
    >
      <Field label="Group name">
        <input className={inputCls} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. School" />
      </Field>
      <Field label="Colour">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(ACCENTS) as Pastel[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setColor(option)}
              aria-pressed={color === option}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                ACCENTS[option].chip,
                color === option ? "ring-2 ring-trim-deep/50" : "opacity-80 hover:opacity-100",
              )}
            >
              <span className={cn("h-2.5 w-2.5 rounded-full", ACCENTS[option].swatch)} />
              {ACCENTS[option].label}
            </button>
          ))}
        </div>
      </Field>
    </FormDialog>
  );
}

function StatusDialog({
  open,
  status,
  onOpenChange,
}: {
  open: boolean;
  status?: StatusPill;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, update } = usePlanner();
  const [name, setName] = useState(status?.name ?? "");
  const [color, setColor] = useState<Pastel>(status?.color ?? "butter");
  if (!data) return null;

  const save = () => {
    if (!name.trim()) return;
    if (status) {
      update((draft) => ({ ...draft, statuses: draft.statuses.map((item) => (item.id === status.id ? { ...item, name: name.trim(), color } : item)) }));
    } else {
      const order = data.statuses.reduce((max, item) => Math.max(max, item.order), -1) + 1;
      update((draft) => ({ ...draft, statuses: [...draft.statuses, { id: makeId("status"), name: name.trim(), color, order }] }));
    }
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={status ? "Edit status" : "New status"}
      description="Statuses are the pills on each card."
      footer={
        <>
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={save} disabled={!name.trim()}>{status ? "Save" : "Create status"}</button>
        </>
      }
    >
      <Field label="Status name">
        <input className={inputCls} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. In Progress" />
      </Field>
      <Field label="Colour">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(ACCENTS) as Pastel[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setColor(option)}
              aria-pressed={color === option}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                ACCENTS[option].chip,
                color === option ? "ring-2 ring-trim-deep/50" : "opacity-80 hover:opacity-100",
              )}
            >
              <span className={cn("h-2.5 w-2.5 rounded-full", ACCENTS[option].swatch)} />
              {ACCENTS[option].label}
            </button>
          ))}
        </div>
      </Field>
    </FormDialog>
  );
}

function CardDialog({
  open,
  card,
  onOpenChange,
}: {
  open: boolean;
  card?: HubCard;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, update } = usePlanner();
  const [title, setTitle] = useState(card?.title ?? "");
  const [description, setDescription] = useState(card?.description ?? "");
  const [groupId, setGroupId] = useState(card?.groupId ?? data?.groups[0]?.id ?? "");
  const [statusId, setStatusId] = useState(card?.statusId ?? data?.statuses[0]?.id ?? "");
  const [frame, setFrame] = useState<CardFrame>(card?.frame ?? "polaroid");
  const [courseId, setCourseId] = useState(card?.courseId ?? "");
  const [image, setImage] = useState<string | undefined>(card?.image);
  const [links, setLinks] = useState<LinkItem[]>(
    card?.links ?? [{ id: makeId("link"), label: "", url: "", platform: "custom" }],
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!data) return null;

  const save = () => {
    if (!title.trim()) {
      setError("Give the card a title.");
      return;
    }
    const cleaned = links
      .filter((link) => link.label.trim() || link.url.trim())
      .map((link) => ({ ...link, label: link.label.trim() || PLATFORM_META[link.platform].label, url: link.url.trim() }));
    const invalid = cleaned.find((link) => !normaliseUrl(link.url));
    if (invalid) {
      setError(`“${invalid.label}” needs a valid http(s) URL.`);
      return;
    }
    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      groupId,
      statusId,
      frame,
      courseId: courseId || undefined,
      image,
      links: cleaned,
    };
    if (card) {
      update((draft) => ({ ...draft, cards: draft.cards.map((entry) => (entry.id === card.id ? { ...entry, ...payload } : entry)) }));
    } else {
      const order = data.cards.reduce((max, entry) => Math.max(max, entry.order), -1) + 1;
      update((draft) => ({ ...draft, cards: [...draft.cards, { id: makeId("card"), order, ...payload }] }));
    }
    onOpenChange(false);
  };

  const remove = () => {
    if (!card) return;
    update((draft) => ({
      ...draft,
      cards: draft.cards.filter((entry) => entry.id !== card.id),
      pins: draft.pins.filter((pin) => pin.cardId !== card.id),
      courses: draft.courses.map((course) => (course.cardId === card.id ? { ...course, cardId: undefined } : course)),
    }));
    toast.success("Card removed.");
    onOpenChange(false);
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      setImage(await compressImage(file, 800, 0.82));
      setError(null);
    } catch {
      setError("That image could not be read.");
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={card ? "Edit card" : "New multi-link card"}
      description="Bundle every link you need for one course, app or system."
      wide
      footer={
        <>
          {card ? (
            confirmDelete ? (
              <button type="button" className={dangerBtn} onClick={remove}>Delete card</button>
            ) : (
              <button type="button" className={dangerBtn} onClick={() => setConfirmDelete(true)}>Delete</button>
            )
          ) : null}
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={save}>{card ? "Save card" : "Create card"}</button>
        </>
      }
    >
      {error ? <InlineError>{error}</InlineError> : null}
      <Field label="Card title">
        <input className={inputCls} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Design Systems Studio" />
      </Field>
      <Field label="Short description">
        <textarea className={inputCls} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is this bundle for?" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Group">
          <select className={inputCls} value={groupId} onChange={(event) => setGroupId(event.target.value)}>
            {data.groups.map((group) => (
              <option key={group.id} value={group.id}>{group.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className={inputCls} value={statusId} onChange={(event) => setStatusId(event.target.value)}>
            {data.statuses.map((status) => (
              <option key={status.id} value={status.id}>{status.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Frame">
          <select className={inputCls} value={frame} onChange={(event) => setFrame(event.target.value as CardFrame)}>
            {FRAMES.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Bind to a course (optional)" hint="A syllabus course can point at this card for quick launch.">
        <select className={inputCls} value={courseId} onChange={(event) => setCourseId(event.target.value)}>
          <option value="">Not bound</option>
          {data.courses.map((course) => (
            <option key={course.id} value={course.id}>{course.name}</option>
          ))}
        </select>
      </Field>

      <Field label="Card image">
        <div className="flex items-center gap-2">
          {image ? <img src={image} alt="Card cover preview" className="h-14 w-14 rounded-lg border border-trim/30 object-cover" /> : null}
          <label className={cn(softBtn, "cursor-pointer")}>
            <ImagePlus className="h-3.5 w-3.5" aria-hidden /> {image ? "Replace image" : "Upload image"}
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => void upload(event.target.files?.[0])} />
          </label>
          {image ? (
            <button type="button" className="text-[10px] font-semibold text-[#7c3330] underline decoration-dotted" onClick={() => setImage(undefined)}>
              Remove
            </button>
          ) : null}
        </div>
      </Field>

      <div>
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Links</p>
          <button
            type="button"
            className="text-[10px] font-bold text-trim-deep"
            onClick={() => setLinks((current) => [...current, { id: makeId("link"), label: "", url: "", platform: "custom" }])}
          >
            + Add link
          </button>
        </div>
        <ul className="mt-1.5 space-y-1.5">
          {links.map((link) => (
            <li key={link.id} className="rounded-xl border border-trim/30 bg-paper/70 p-2">
              <div className="grid gap-1.5 sm:grid-cols-[1fr_1.4fr_auto_auto]">
                <input
                  className={tinyInputCls}
                  value={link.label}
                  aria-label="Link label"
                  placeholder="Label"
                  onChange={(event) => setLinks((current) => current.map((entry) => (entry.id === link.id ? { ...entry, label: event.target.value } : entry)))}
                />
                <input
                  className={tinyInputCls}
                  value={link.url}
                  aria-label="Link URL"
                  placeholder="https://…"
                  onChange={(event) => setLinks((current) => current.map((entry) => (entry.id === link.id ? { ...entry, url: event.target.value } : entry)))}
                />
                <select
                  className={tinyInputCls}
                  aria-label="Platform"
                  value={link.platform}
                  onChange={(event) => setLinks((current) => current.map((entry) => (entry.id === link.id ? { ...entry, platform: event.target.value as Platform } : entry)))}
                >
                  {PLATFORMS.map((platform) => (
                    <option key={platform} value={platform}>{PLATFORM_META[platform].label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="Remove link"
                  className="inline-flex items-center justify-center rounded-lg px-1 text-ink-soft hover:bg-strawberry/40 hover:text-[#7c3330]"
                  onClick={() => setLinks((current) => current.filter((entry) => entry.id !== link.id))}
                >
                  <Link2 className="h-3 w-3" />
                </button>
              </div>
            </li>
          ))}
          {links.length === 0 ? <li className="text-[11px] italic text-ink-soft">No links yet — add the LMS, repo, notes or live app.</li> : null}
        </ul>
        <p className="mt-1 text-[10px] text-ink-soft">Only http(s) links are accepted. Empty rows are dropped when you save.</p>
      </div>
    </FormDialog>
  );
}
