import { ArrowLeft, ChevronRight, Menu, Search } from "lucide-react";
import { Link, useLocation } from "react-router";

import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { cn } from "../ui/utils";
import { useAdminSearchSlot } from "./AdminSearchContext";
import { ADMIN_NAV_ITEMS } from "./AdminSidebar";
import { adminInput } from "./tokens";

interface AdminTopbarProps {
  onOpenSidebar: () => void;
  userEmail?: string;
}

function findAdminLabel(pathname: string): string {
  const match = ADMIN_NAV_ITEMS.find((item) => pathname.startsWith(item.to));
  return match?.label ?? "Tổng quan";
}

function getInitial(email?: string): string {
  const trimmed = (email ?? "").trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "Q";
}

/**
 * Shared admin topbar matching mockup mobile bar (.mt.ad) and keeping desktop
 * breadcrumb + bound page search cleanly integrated into the admin canvas.
 */
export function AdminTopbar({ onOpenSidebar, userEmail }: AdminTopbarProps) {
  const location = useLocation();
  const label = findAdminLabel(location.pathname);
  const { handler } = useAdminSearchSlot();

  const isDashboard = location.pathname === "/admin" || location.pathname === "/admin/dashboard";
  const initial = getInitial(userEmail);

  return (
    <header className="sticky top-0 z-30 border-b border-app-line bg-app-surface lg:border-b-0 lg:bg-app-bg/95 lg:backdrop-blur-sm">
      <div className="flex h-16 items-center justify-between gap-3 px-2 sm:px-4 lg:h-14 lg:max-w-[1192px] lg:px-12">
        {/* Left: mobile menu + label; desktop breadcrumb */}
        <div className="flex min-w-0 items-center gap-1.5 lg:gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-11 text-app-ink hover:bg-app-bg-subtle lg:hidden"
            onClick={onOpenSidebar}
            aria-label="Mở menu quản trị"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>

          {/* Desktop breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex"
          >
            <Link
              to="/admin/dashboard"
              className="rounded-md px-1.5 py-0.5 font-medium text-app-ink-muted transition-colors hover:text-app-ink motion-reduce:transition-none"
            >
              Quản trị
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-app-ink-muted" aria-hidden="true" />
            <span className="truncate font-semibold text-app-ink">{label}</span>
          </nav>

          {/* Mobile title with optional back link */}
          <div className="flex min-w-0 items-center gap-1.5 lg:hidden">
            {!isDashboard ? (
              <Link
                to="/admin/dashboard"
                aria-label="Quay lại tổng quan quản trị"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink motion-reduce:transition-none"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : null}
            <span className="truncate font-semibold text-app-ink">
              {isDashboard ? "Quản trị" : label}
            </span>
          </div>
        </div>

        {/* Right: desktop search when registered; mobile avatar circle */}
        <div className="flex items-center gap-2 pr-2 lg:pr-0">
          {handler ? (
            <div className="hidden w-72 md:block lg:w-80">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-ink-muted"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={handler.value}
                  onChange={(event) => handler.onChange(event.target.value)}
                  placeholder={handler.placeholder}
                  className={cn(adminInput, "h-10 rounded-[10px] pl-9 text-sm")}
                  aria-label="Tìm kiếm trên trang admin"
                />
              </div>
            </div>
          ) : null}

          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-app-accent-soft text-[15px] font-bold text-app-accent lg:hidden"
          >
            {initial}
          </span>
        </div>
      </div>
    </header>
  );
}
