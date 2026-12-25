import { CalendarDays, ChevronRight, CreditCard, Mail, Package, UserRound } from "lucide-react";
import { Link } from "react-router";
import { PageBackLink } from "../components/PageBackLink";

const SUPPORT_EMAIL = import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";
const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Hỗ trợ Dear Our Future")}`;

const SUPPORT_TOPICS = [
  {
    icon: UserRound,
    title: "Tài khoản và dữ liệu",
    description: "Đăng nhập, khôi phục quyền truy cập, xuất hoặc xóa dữ liệu.",
    to: "/help#settings-guide",
  },
  {
    icon: CreditCard,
    title: "Thanh toán Plus",
    description: "Biên nhận, kích hoạt, hủy gia hạn hoặc yêu cầu hoàn tiền.",
    to: "/billing/faq",
  },
  {
    icon: CalendarDays,
    title: "Kế hoạch 12 tuần",
    description: "Việc hôm nay, đánh giá tuần hoặc đồng bộ giữa các thiết bị.",
    to: "/help#weekly-progress",
  },
  {
    icon: Package,
    title: "Đơn kit",
    description: "Giao hàng, đổi thông tin nhận hoặc kiểm tra trạng thái đơn.",
    to: "/order",
  },
];

export function ContactPage() {
  return (
    <article className="mx-auto w-full max-w-[1192px] space-y-7 px-5 py-6 lg:px-12 lg:py-8">
      <div className="space-y-2">
        <PageBackLink fallback="/" />
        <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
          Liên hệ hỗ trợ
        </h1>
        <p className="text-[16px] leading-relaxed text-app-ink-muted">
          Chọn chủ đề để xem câu trả lời, hoặc viết thẳng cho chúng tôi.
        </p>
      </div>

      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* Left column */}
        <div className="space-y-7">
          <section className="space-y-3" aria-label="Các nhóm hỗ trợ">
            <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
              Bạn cần giúp việc gì?
            </h2>
            <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
              {SUPPORT_TOPICS.map(({ description, icon: Icon, title, to }) => (
                <Link
                  key={title}
                  to={to}
                  className="flex min-h-[72px] items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
                >
                  <Icon className="size-[22px] shrink-0 text-app-ink-muted" strokeWidth={1.8} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-app-ink">{title}</p>
                    <p className="mt-0.5 text-[14px] leading-snug text-app-ink-muted">{description}</p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
              Gửi kèm để được xử lý nhanh
            </h2>
            <ul className="list-disc space-y-2 pl-5 text-[15px] leading-[1.65] text-app-ink-soft">
              <li>Email tài khoản bạn dùng để đăng nhập.</li>
              <li>Đường dẫn hoặc màn hình đang gặp lỗi.</li>
              <li>Mã đơn hàng hoặc thời điểm thanh toán nếu liên quan đến Plus.</li>
              <li>Ảnh chụp màn hình lúc gặp lỗi.</li>
            </ul>
          </section>
        </div>

        {/* Right column — direct email panel */}
        <aside className="space-y-4 rounded-card border border-app-line bg-app-surface p-5 sm:p-6">
          <div className="space-y-2">
            <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
              Gửi email cho chúng tôi
            </h2>
            <p className="text-[15px] leading-relaxed text-app-ink-muted">
              Bạn vẫn liên hệ được khi không đăng nhập được. Phản hồi trong 24 giờ.
            </p>
          </div>

          <a
            href={SUPPORT_MAILTO}
            className="inline-flex break-all text-[15px] font-semibold text-app-accent hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>

          <a
            href={SUPPORT_MAILTO}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent px-5 text-[15px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          >
            <Mail className="size-[18px]" aria-hidden="true" />
            Gửi email
          </a>
        </aside>
      </div>

      <nav
        className="flex flex-wrap gap-x-5 gap-y-2 border-t border-app-line pt-5 text-[14px]"
        aria-label="Liên kết hỗ trợ liên quan"
      >
        <Link className="font-semibold text-app-accent hover:underline" to="/help">
          Trung tâm trợ giúp
        </Link>
        <Link className="font-semibold text-app-accent hover:underline" to="/billing/faq">
          Hỏi đáp thanh toán
        </Link>
        <Link className="font-semibold text-app-accent hover:underline" to="/privacy">
          Chính sách bảo mật
        </Link>
        <Link className="font-semibold text-app-accent hover:underline" to="/terms">
          Điều khoản dịch vụ
        </Link>
      </nav>
    </article>
  );
}
