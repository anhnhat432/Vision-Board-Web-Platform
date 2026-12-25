"use client";

import {
  ChevronsUpDown,
  CreditCard,
  HelpCircle,
  LogOut,
  Settings as SettingsIcon,
  User as UserIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

import { BrandLogo } from "../shared/MascotArtwork";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import type { NavItem } from "./navConfig";
import { SyncStatusPill } from "./SyncStatusPill";

export interface AppSidebarUser {
  email: string | null;
  displayName: string | null;
  avatarLetter: string;
  planLabel: string;
}

export interface AppSidebarProps {
  primaryNavItems: NavItem[];
  secondaryNavItems: NavItem[];
  isActive: (path: string) => boolean;
  onNavigate: (path: string) => void;
  onPrefetch: (path: string) => void;
  onOpenGuide: () => void;
  resolvedTheme: "light" | "dark";
  onToggleTheme: () => void;
  user: AppSidebarUser | null;
  demoMode?: boolean;
  onAuthNavigate: (mode: "signin" | "signup") => void;
  onOpenSettings: () => void;
  onOpenAccountInfo: () => void;
  onOpenBilling?: () => void;
  onSignOut: () => void;
  isSigningOut: boolean;
  shellBadgeStyle: CSSProperties;
}

export function AppSidebar({
  primaryNavItems,
  secondaryNavItems,
  isActive,
  onNavigate,
  onPrefetch,
  onOpenGuide,
  user,
  demoMode = false,
  onAuthNavigate,
  onOpenSettings,
  onOpenAccountInfo,
  onOpenBilling,
  onSignOut,
  isSigningOut,
}: AppSidebarProps) {
  return (
    <aside
      aria-label="Điều hướng chính"
      className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[248px] lg:flex-col lg:justify-between border-r border-app-line bg-app-surface px-4 pb-5 pt-6 text-app-ink"
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="flex items-center rounded-[10px] px-2 py-1 text-left transition-colors duration-150 hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          aria-label="Về trang chủ Dear Our Future"
        >
          <BrandLogo />
        </button>

        <nav className="mt-7 flex-1 overflow-y-auto" aria-label="Mục điều hướng">
          <ul className="flex flex-col gap-0.5">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <li key={item.path}>
                  <button
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => onNavigate(item.path)}
                    onPointerEnter={() => onPrefetch(item.path)}
                    className={`flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 ${
                      active
                        ? "bg-app-accent-soft font-semibold text-app-accent"
                        : "font-medium text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                    }`}
                  >
                    <Icon className="size-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {secondaryNavItems.length > 0 ? (
            <ul className="mt-4 flex flex-col gap-0.5 border-t border-app-line pt-4">
              {secondaryNavItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <li key={item.path}>
                    <button
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() => onNavigate(item.path)}
                      onPointerEnter={() => onPrefetch(item.path)}
                      className={`flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 ${
                        active
                          ? "bg-app-accent-soft font-semibold text-app-accent"
                          : "font-medium text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                      }`}
                    >
                      <Icon className="size-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </nav>
      </div>

      <div className="shrink-0 border-t border-app-line pt-3">
        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Mở menu tài khoản"
                title={user.email ?? user.displayName ?? undefined}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left transition-colors duration-150 hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
              >
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-app-accent-soft text-[15px] font-bold text-app-accent"
                  aria-hidden="true"
                >
                  {user.avatarLetter}
                </span>
                <div className="min-w-0 flex-1 leading-[1.35]">
                  <p className="truncate text-[14px] font-semibold text-app-ink">
                    {user.displayName ?? user.email ?? "Tài khoản"}
                  </p>
                  <p className="truncate text-[13px] text-app-ink-muted">Gói {user.planLabel}</p>
                </div>
                <ChevronsUpDown className="size-[18px] shrink-0 text-app-ink-muted" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              align="start"
              className="w-[240px] rounded-[14px] border border-app-line bg-app-surface p-1.5 shadow-app-lg"
            >
              <DropdownMenuLabel className="mb-1 border-b border-app-line px-2.5 py-2 normal-case tracking-normal">
                <p className="truncate text-[14px] font-semibold text-app-ink">
                  {user.email ?? user.displayName ?? "Tài khoản"}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{user.planLabel}</Badge>
                  {!demoMode ? <SyncStatusPill compact /> : null}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  onOpenAccountInfo();
                }}
                className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-[14px] text-app-ink hover:bg-app-bg-subtle focus:bg-app-bg-subtle focus:text-app-ink"
              >
                <UserIcon className="size-4 text-app-ink-muted" />
                Thông tin tài khoản
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  onOpenSettings();
                }}
                className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-[14px] text-app-ink hover:bg-app-bg-subtle focus:bg-app-bg-subtle focus:text-app-ink"
              >
                <SettingsIcon className="size-4 text-app-ink-muted" />
                Cài đặt
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  if (onOpenBilling) onOpenBilling();
                  else onNavigate("/billing/plan");
                }}
                className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-[14px] text-app-ink hover:bg-app-bg-subtle focus:bg-app-bg-subtle focus:text-app-ink"
              >
                <CreditCard className="size-4 text-app-ink-muted" />
                Quản lý gói
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  onOpenGuide();
                }}
                className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-[14px] text-app-ink hover:bg-app-bg-subtle focus:bg-app-bg-subtle focus:text-app-ink"
              >
                <HelpCircle className="size-4 text-app-ink-muted" />
                Hướng dẫn nhanh
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1 bg-app-line" />
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  onSignOut();
                }}
                disabled={isSigningOut}
                className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-[14px] text-app-status-error focus:bg-[var(--app-status-error-soft)] focus:text-app-status-error"
              >
                <LogOut className="size-4" />
                {isSigningOut ? "Đang đăng xuất..." : "Đăng xuất"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="flex flex-col gap-2">
            <Button size="sm" className="w-full" onClick={() => onAuthNavigate("signup")}>
              Đăng ký
            </Button>
            <Button variant="outline" size="sm" className="w-full" onClick={() => onAuthNavigate("signin")}>
              Đăng nhập
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
}
