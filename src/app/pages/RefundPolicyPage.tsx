import { Clock } from "lucide-react";
import { Link } from "react-router";
import { PageBackLink } from "../components/PageBackLink";

const SUPPORT_EMAIL = import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";
const REFUND_WINDOW_DAYS = Number.parseInt(import.meta.env.VITE_REFUND_WINDOW_DAYS?.trim() || "7", 10);
const REFUND_MAX_USED_PERCENT = Number.parseInt(import.meta.env.VITE_REFUND_MAX_USED_PERCENT?.trim() || "25", 10);
const LAST_UPDATED = "15/05/2026";

function getSafePositiveNumber(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function RefundPolicyPage() {
  const refundWindowDays = getSafePositiveNumber(REFUND_WINDOW_DAYS, 7);
  const refundMaxUsedPercent = getSafePositiveNumber(REFUND_MAX_USED_PERCENT, 25);

  return (
    <article className="mx-auto w-full max-w-[760px] space-y-6 px-5 py-6 lg:px-12 lg:py-8">
      <div className="space-y-2">
        <PageBackLink fallback="/" />
        <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
          Chính sách hoàn tiền
        </h1>
        <p className="text-[16px] text-app-ink-muted">Cập nhật lần cuối {LAST_UPDATED}</p>
      </div>

      {/* Highlight processing time note */}
      <div className="flex items-start gap-3 rounded-card bg-app-accent-soft px-4 py-3.5 text-[15px] leading-relaxed text-app-ink">
        <Clock className="mt-0.5 size-5 shrink-0 text-app-accent" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Xử lý trong 3–7 ngày làm việc</strong> sau khi nhận đủ thông tin đối chiếu.
          Quy trình hoàn tiền được xét duyệt thủ công và cần kèm mã đơn hàng.
        </p>
      </div>

      <div className="space-y-6 text-[15px] leading-[1.7] text-app-ink-soft">
        <p>
          Dear Our Future cho phép hoàn tiền thủ công cho gói Plus trong một số trường hợp hợp lý. Quy trình này không
          tự động trừ tiền qua cổng thanh toán: bạn gửi yêu cầu, đội ngũ hỗ trợ kiểm tra, admin duyệt và chuyển khoản
          lại vào tài khoản ngân hàng bạn cung cấp.
        </p>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            1. Điều kiện hoàn tiền
          </h2>
          <p>
            Chúng tôi cho phép hoàn tiền trong <strong className="font-semibold text-app-ink">{refundWindowDays} ngày</strong>{" "}
            kể từ ngày thanh toán nếu bạn chưa sử dụng quá{" "}
            <strong className="font-semibold text-app-ink">{refundMaxUsedPercent}%</strong> chu kỳ Plus hiện tại. Với gói
            12 tuần, mức sử dụng được ước tính theo thời gian đã trôi qua trong chu kỳ và thông tin vận hành liên quan
            đến đơn hàng.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Đơn hàng phải ở trạng thái đã thanh toán.</li>
            <li>Email tài khoản cần được xác minh để chúng tôi đối chiếu đúng chủ tài khoản.</li>
            <li>Mỗi đơn hàng chỉ nên có một yêu cầu hoàn tiền đang chờ xử lý tại một thời điểm.</li>
            <li>
              Chúng tôi có thể từ chối yêu cầu nếu phát hiện lạm dụng, gian lận hoặc thông tin chuyển khoản không khớp.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            2. Cách gửi yêu cầu
          </h2>
          <p>
            Cách nhanh nhất là mở trang{" "}
            <Link to="/billing/plan" className="font-semibold text-app-accent hover:underline">
              Gói và thanh toán
            </Link>
            , chọn đơn hàng đã thanh toán còn trong thời hạn và bấm{" "}
            <strong className="font-semibold text-app-ink">“Yêu cầu hoàn tiền”</strong>. Biểu mẫu sẽ tự điền mã đơn hàng,
            bạn chỉ cần bổ sung lý do, email liên hệ và tài khoản ngân hàng nhận tiền hoàn.
          </p>
          <p>
            Nếu không mở được ứng dụng, gửi email đến{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-app-accent hover:underline">
              {SUPPORT_EMAIL}
            </a>{" "}
            kèm mã đơn hàng, email tài khoản, lý do hoàn tiền và tài khoản ngân hàng nhận hoàn tiền theo định dạng “Ngân
            hàng - Số TK - Chủ TK”.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            Quy trình xử lý thủ công
          </h2>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Bạn gửi yêu cầu hoàn tiền trong ứng dụng hoặc qua email hỗ trợ.</li>
            <li>Admin kiểm tra đơn hàng, trạng thái thanh toán, thời hạn và mức sử dụng chu kỳ.</li>
            <li>Nếu được duyệt, admin chuyển khoản hoàn tiền thủ công vào tài khoản bạn cung cấp.</li>
            <li>Hệ thống gửi email cập nhật khi yêu cầu đã được xử lý hoặc bị từ chối.</li>
          </ol>
          <p className="text-[14px] text-app-ink-muted">
            Thời gian xử lý thông thường: 3-7 ngày làm việc sau khi chúng tôi nhận đủ thông tin đối chiếu.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            3. Hủy gói và chu kỳ chưa dùng
          </h2>
          <p>
            Plus chạy theo chu kỳ bạn đã thanh toán. Nếu tài khoản của bạn có lịch gia hạn và bạn không muốn tiếp tục,
            hãy bấm <strong className="font-semibold text-app-ink">“Tôi không muốn dùng nữa”</strong> trong trang gói để
            đặt kết thúc vào cuối chu kỳ hiện tại; quyền Plus vẫn dùng được đến ngày kết thúc đó. Nếu đơn hàng vẫn còn
            trong thời hạn hoàn tiền, bạn có thể gửi{" "}
            <strong className="font-semibold text-app-ink">“Yêu cầu hoàn tiền cho chu kỳ chưa dùng”</strong> để đội ngũ
            hỗ trợ xét duyệt thủ công như một yêu cầu riêng.
          </p>
        </section>
      </div>
    </article>
  );
}
