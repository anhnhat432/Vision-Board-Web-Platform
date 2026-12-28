import {
  ArrowLeft,
  BadgeCheck,
  ChartColumn,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  ScrollText,
  Settings,
  TicketPercent,
  Undo2,
  Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { Link, NavLink } from "react-router";

import { type AppMode, getAppMode } from "../../utils/app-mode";
import { cn } from "../ui/utils";

export interface AdminNavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  badge?: number;
}

export interface AdminNavGroup {
  id: "overview" | "customers" | "business" | "operations" | "system";
  label: string;
  items: AdminNavItem[];
}

export function getAdminNavGroups(appMode: AppMode = getAppMode()): AdminNavGroup[] {
  return [
    {
      id: "overview",
      label: "Tổng quan",
      items: [{ to: "/admin/dashboard", label: "Tổng quan", icon: LayoutDashboard }],
    },
    {
      id: "operations",
      label: "Đơn và thanh toán",
      items: [
        { to: "/admin/orders", label: "Đơn hàng", icon: ClipboardList },
        { to: "/admin/payments", label: "Thanh toán", icon: CreditCard },
        { to: "/admin/refunds", label: "Hoàn tiền", icon: Undo2 },
      ],
    },
    {
      id: "business",
      label: "Báo cáo và khách hàng",
      items: [
        ...(appMode === "real"
          ? [
              {
                to: "/admin/reports/sales",
                label: "Báo cáo",
                icon: ChartColumn,
              },
            ]
          : []),
        { to: "/admin/users", label: "Người dùng", icon: Users },
        { to: "/admin/subscriptions", label: "Gói đăng ký", icon: BadgeCheck },
        { to: "/admin/email-history", label: "Email", icon: Mail },
      ],
    },
    {
      id: "customers",
      label: "Cửa hàng",
      items: [
        { to: "/admin/catalog", label: "Sản phẩm kit", icon: Package },
        { to: "/admin/discounts", label: "Giảm giá", icon: TicketPercent },
      ],
    },
    {
      id: "system",
      label: "Hệ thống",
      items: [
        { to: "/admin/settings", label: "Cài đặt", icon: Settings },
        { to: "/admin/audit-logs", label: "Nhật ký hệ thống", icon: ScrollText },
      ],
    },
  ];
}

export function getAdminNavItems(appMode: AppMode = getAppMode()): AdminNavItem[] {
  return getAdminNavGroups(appMode).flatMap((group) => group.items);
}

export const ADMIN_NAV_GROUPS = getAdminNavGroups();
export const ADMIN_NAV_ITEMS = ADMIN_NAV_GROUPS.flatMap((group) => group.items);

interface AdminSidebarProps {
  email: string;
  onLogout: () => void;
  pendingCounts?: Partial<Record<string, number>>;
  onNavigate?: () => void;
}

export function AdminSidebar({ email, onLogout, pendingCounts, onNavigate }: AdminSidebarProps) {
  const navItems = ADMIN_NAV_ITEMS;

  return (
    <aside className="flex h-full w-full flex-col justify-between bg-app-surface px-4 pb-5 pt-6">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2.5 px-2">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-app-accent font-display text-[18px] font-bold text-[var(--app-highlight)] dark:text-[var(--app-ink-on-accent)]"
          >
            D
          </span>
          <span className="truncate font-display text-[18px] font-bold tracking-tight text-app-ink">
            Quản trị
          </span>
        </div>

        <nav className="mt-7 flex-1 space-y-0.5 overflow-y-auto" aria-label="Điều hướng quản trị">
          {navItems.map((item) => {
            const badge = pendingCounts?.[item.to];
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                end={item.to === "/admin/dashboard"}
                className={({ isActive }) =>
                  cn(
                    "group flex h-10 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium transition-colors duration-150 motion-reduce:transition-none",
                    isActive
                      ? "bg-app-accent-soft font-semibold text-app-accent"
                      : "text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0",
                        isActive ? "text-app-accent" : "text-app-ink-muted group-hover:text-app-ink",
                      )}
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {typeof badge === "number" && badge > 0 ? (
                      <span className="text-[13px] font-semibold tabular-nums text-app-ink">
                        {badge}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-4 space-y-1 border-t border-app-line pt-3">
        <Link
          to="/dashboard"
          onClick={onNavigate}
          className="flex h-10 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-app-ink-muted transition-colors duration-150 hover:bg-app-bg-subtle hover:text-app-ink motion-reduce:transition-none"
        >
          <ArrowLeft className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span className="truncate">Về ứng dụng</span>
        </Link>

        <div className="flex items-center justify-between gap-2 px-3 pt-1">
          <span className="min-w-0 truncate text-xs text-app-ink-muted" title={email}>
            {email}
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-app-ink-muted transition-colors duration-150 hover:bg-[var(--app-status-error-soft)] hover:text-app-status-error motion-reduce:transition-none"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Đăng xuất
          </button>
        </div>
      </div>
    </aside>
  );
}
