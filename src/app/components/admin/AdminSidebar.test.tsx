import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { AdminSidebar, getAdminNavGroups, getAdminNavItems } from "./AdminSidebar";

describe("AdminSidebar", () => {
  it("groups every real-mode destination in Vietnamese and hides sales report in demo mode", () => {
    expect(getAdminNavGroups("real").map((group) => [group.label, group.items.map((item) => item.label)])).toEqual([
      ["Tổng quan", ["Tổng quan"]],
      ["Đơn và thanh toán", ["Đơn hàng", "Thanh toán", "Hoàn tiền"]],
      ["Báo cáo và khách hàng", ["Báo cáo", "Người dùng", "Gói đăng ký", "Email"]],
      ["Cửa hàng", ["Sản phẩm kit", "Giảm giá"]],
      ["Hệ thống", ["Cài đặt", "Nhật ký hệ thống"]],
    ]);

    expect(getAdminNavItems("demo").some((item) => item.to === "/admin/reports/sales")).toBe(false);
  });

  it("marks the current destination and shows pending counts", () => {
    render(
      <MemoryRouter initialEntries={["/admin/payments"]}>
        <AdminSidebar email="admin@example.test" onLogout={vi.fn()} pendingCounts={{ "/admin/payments": 3 }} />
      </MemoryRouter>,
    );

    const paymentLink = screen.getByRole("link", { name: /Thanh toán/ });
    expect(paymentLink).toHaveAttribute("aria-current", "page");
    expect(within(paymentLink).getByText("3")).toBeInTheDocument();
  });

  it("renders the return-to-app link and admin sign-out action", () => {
    render(
      <MemoryRouter initialEntries={["/admin/dashboard"]}>
        <AdminSidebar email="admin@example.com" onLogout={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Về ứng dụng" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("button", { name: "Đăng xuất" })).toBeInTheDocument();
  });
});
