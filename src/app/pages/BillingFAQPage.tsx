import { LifeBuoy } from "lucide-react";
import { Link } from "react-router";
import { PageBackLink } from "../components/PageBackLink";
import { REFUND_POLICY_CONFIG } from "../utils/refund-policy-config";

const SUPPORT_EMAIL = import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";
const { refundWindowDays, refundMaxUsedPercent } = REFUND_POLICY_CONFIG;

const FAQ_ITEMS: Array<{
  question: string;
  answer: string;
  emailLink?: boolean;
  link?: string;
  linkLabel?: string;
}> = [
  {
    question: "Làm sao biết đã thanh toán thành công?",
    answer: "Bạn nhận biên nhận qua email và thấy gói Plus trong tài khoản.",
  },
  {
    question: "Chuyển khoản rồi mà chưa có Plus?",
    answer: "Thường mất 1 đến 2 phút. Sau 10 phút vẫn chưa có, gửi mã đơn tới",
    emailLink: true,
  },
  {
    question: "Chuyển sai số tiền hoặc nội dung?",
    answer: "Gửi ảnh giao dịch cho hỗ trợ, chúng tôi đối chiếu thủ công.",
  },
  {
    question: "Hoàn tiền thế nào?",
    answer: `Trong ${refundWindowDays} ngày và dùng chưa quá ${refundMaxUsedPercent}% chu kỳ. Xem`,
    link: "/refund-policy",
    linkLabel: "Chính sách hoàn tiền",
  },
  {
    question: "Có hóa đơn VAT không?",
    answer: "Mặc định là biên nhận điện tử. Cần hóa đơn VAT, hãy liên hệ hỗ trợ.",
  },
];

export function BillingFAQPage() {
  return (
    <article className="mx-auto w-full max-w-[1192px] px-5 py-6 lg:px-12 lg:py-8">
      <div className="max-w-[760px] space-y-6">
      <div className="space-y-2">
        <PageBackLink href="/billing/plan" label="Gói và thanh toán" ariaLabel="Quay lại Gói và thanh toán" />
        <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
          Hỏi đáp thanh toán
        </h1>
      </div>

      <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
        {FAQ_ITEMS.map((item) => (
          <section key={item.question} className="space-y-1 px-4 py-4 sm:px-5">
            <h2 className="text-[16px] font-semibold text-app-ink">{item.question}</h2>
            <p className="text-[14px] leading-relaxed text-app-ink-muted">
              {item.answer}
              {item.emailLink ? (
                <>
                  {" "}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-app-accent hover:underline">
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </>
              ) : null}
              {item.link ? (
                <>
                  {" "}
                  <Link to={item.link} className="font-semibold text-app-accent hover:underline">
                    {item.linkLabel}
                  </Link>
                  .
                </>
              ) : null}
            </p>
          </section>
        ))}
      </div>

      <div className="flex flex-col items-start gap-3 rounded-card bg-app-accent-soft px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
        <LifeBuoy className="size-5 shrink-0 text-app-accent" aria-hidden="true" />
        <p className="flex-1 text-[15px] leading-relaxed text-app-ink">
          <strong className="font-semibold">Cần kiểm tra một đơn cụ thể?</strong> Gửi mã đơn cho hỗ trợ.
        </p>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
        >
          Gửi email
        </a>
      </div>
      </div>
    </article>
  );
}
