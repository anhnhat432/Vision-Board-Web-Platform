"use client";

import { ArrowRight, CornerDownLeft, Search, Sparkles, Target, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import type { NavItem } from "./navConfig";

export interface CommandPaletteGoal {
  id: string;
  title: string;
  hasTwelveWeek: boolean;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navItems: NavItem[];
  goals: CommandPaletteGoal[];
  onNavigate: (path: string) => void;
  onOpenGoal: (goalId: string) => void;
  onOpenTwelveWeek: (goalId: string) => void;
}

type Action =
  | { kind: "nav"; key: string; label: string; description?: string; path: string; icon: NavItem["icon"] }
  | { kind: "goal"; key: string; label: string; description: string; goalId: string }
  | { kind: "twelve"; key: string; label: string; description: string; goalId: string };

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function CommandPalette({
  open,
  onOpenChange,
  navItems,
  goals,
  onNavigate,
  onOpenGoal,
  onOpenTwelveWeek,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setHighlight(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const actions = useMemo<Action[]>(() => {
    const navActions: Action[] = navItems.map((item) => ({
      kind: "nav",
      key: `nav:${item.path}`,
      label: item.label,
      description: `Đi đến ${item.label.toLowerCase()}`,
      path: item.path,
      icon: item.icon,
    }));
    const goalActions: Action[] = goals.flatMap((goal) => {
      const base: Action = {
        kind: "goal",
        key: `goal:${goal.id}`,
        label: goal.title,
        description: "Mở mục tiêu",
        goalId: goal.id,
      };
      if (!goal.hasTwelveWeek) return [base];
      return [
        base,
        {
          kind: "twelve",
          key: `twelve:${goal.id}`,
          label: `Mở 12 tuần — ${goal.title}`,
          description: "Vào kế hoạch 12 tuần",
          goalId: goal.id,
        },
      ];
    });
    return [...navActions, ...goalActions];
  }, [navItems, goals]);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return actions;
    return actions.filter(
      (action) => normalize(action.label).includes(q) || normalize(action.description ?? "").includes(q),
    );
  }, [actions, query]);

  const groupedSections = useMemo(() => {
    const navItemsWithIndex: Array<{ action: Action; flatIndex: number }> = [];
    const goalItemsWithIndex: Array<{ action: Action; flatIndex: number }> = [];
    filtered.forEach((action, flatIndex) => {
      if (action.kind === "nav") {
        navItemsWithIndex.push({ action, flatIndex });
      } else {
        goalItemsWithIndex.push({ action, flatIndex });
      }
    });
    return { navItemsWithIndex, goalItemsWithIndex };
  }, [filtered]);

  useEffect(() => {
    if (highlight >= filtered.length) setHighlight(0);
  }, [filtered.length, highlight]);

  const runAction = (action: Action) => {
    onOpenChange(false);
    if (action.kind === "nav") onNavigate(action.path);
    if (action.kind === "goal") onOpenGoal(action.goalId);
    if (action.kind === "twelve") onOpenTwelveWeek(action.goalId);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight((index) => Math.min(index + 1, Math.max(0, filtered.length - 1)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const action = filtered[highlight];
      if (action) runAction(action);
    }
  };

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLButtonElement>(`[data-cmd-index="${highlight}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [highlight, open]);

  const renderRow = (action: Action, flatIndex: number) => {
    const isActive = flatIndex === highlight;
    const Icon = action.kind === "nav" ? action.icon : action.kind === "twelve" ? Sparkles : Target;
    return (
      <button
        key={action.key}
        type="button"
        data-cmd-index={flatIndex}
        onMouseEnter={() => setHighlight(flatIndex)}
        onClick={() => runAction(action)}
        className={`group flex min-h-12 w-full items-center gap-3 rounded-[10px] px-3.5 py-2 text-left text-[15px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35 ${
          isActive
            ? "bg-app-accent-soft font-semibold text-app-accent"
            : "font-medium text-app-ink hover:bg-app-bg-subtle"
        }`}
      >
        <Icon
          className={`size-5 shrink-0 ${isActive ? "text-app-accent" : "text-app-ink-muted"}`}
          strokeWidth={1.8}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate">{action.label}</span>
        {isActive ? (
          <span className="hidden items-center gap-1 text-[12px] font-medium text-app-accent/80 sm:inline-flex">
            Enter
            <CornerDownLeft className="size-3" aria-hidden="true" />
          </span>
        ) : (
          <ArrowRight className="size-4 shrink-0 text-transparent transition-colors group-hover:text-app-ink-muted" aria-hidden="true" />
        )}
      </button>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-0 overflow-hidden border-app-line bg-app-surface p-0 sm:p-0 shadow-app-lg [&>button[data-slot=dialog-close]]:hidden max-sm:fixed max-sm:inset-0 max-sm:left-0 max-sm:top-0 max-sm:h-[100dvh] max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0 sm:max-w-[580px] sm:rounded-[18px]">
        <DialogTitle className="sr-only">Tìm nhanh</DialogTitle>

        {/* Header search row matching mockup 58 */}
        <div className="flex shrink-0 items-center gap-3 border-b border-app-line px-5 py-4 focus-within:bg-app-bg-subtle/40">
          <Search className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setHighlight(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Tìm trang hoặc mục tiêu"
            className="min-w-0 flex-1 !border-0 bg-transparent text-[17px] text-app-ink !shadow-none !outline-none !ring-0 placeholder:text-app-ink-muted focus:!border-0 focus:!shadow-none focus:!outline-none focus:!ring-0"
            aria-label="Tìm trang hoặc mục tiêu"
          />
          <span className="hidden shrink-0 text-[13px] text-app-ink-muted sm:inline">Esc để đóng</span>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Đóng tìm nhanh"
            className="flex size-10 shrink-0 items-center justify-center rounded-control text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink sm:hidden"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {/* Grouped results matching mockup 58 ("Đi tới" + "Mục tiêu") */}
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:max-h-[62vh]">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-[14px] text-app-ink-muted">Không có kết quả phù hợp.</div>
          ) : (
            <div className="space-y-3">
              {groupedSections.navItemsWithIndex.length > 0 ? (
                <div className="space-y-0.5">
                  <p className="px-3.5 py-1.5 text-[13px] font-medium text-app-ink-muted">Đi tới</p>
                  {groupedSections.navItemsWithIndex.map(({ action, flatIndex }) => renderRow(action, flatIndex))}
                </div>
              ) : null}

              {groupedSections.goalItemsWithIndex.length > 0 ? (
                <div className="space-y-0.5">
                  <p className="px-3.5 py-1.5 text-[13px] font-medium text-app-ink-muted">Mục tiêu</p>
                  {groupedSections.goalItemsWithIndex.map(({ action, flatIndex }) => renderRow(action, flatIndex))}
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="hidden shrink-0 items-center justify-between gap-2 border-t border-app-line bg-app-bg-subtle/60 px-5 py-2.5 text-[12px] text-app-ink-muted sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-app-line bg-app-surface px-1.5 py-0.5 font-medium">↑</kbd>
            <kbd className="rounded border border-app-line bg-app-surface px-1.5 py-0.5 font-medium">↓</kbd>
            điều hướng · Enter để mở
          </span>
          <span>{filtered.length} kết quả</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
