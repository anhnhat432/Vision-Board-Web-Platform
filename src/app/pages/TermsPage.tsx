import { Link } from "react-router";
import { PageBackLink } from "../components/PageBackLink";

const SUPPORT_EMAIL = import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";

const LAST_UPDATED = "14/05/2026";

export function TermsPage() {
  return (
    <article className="mx-auto w-full max-w-[1192px] px-5 py-6 lg:px-12 lg:py-8">
      <div className="max-w-[760px] space-y-6">
      <div className="space-y-2">
        <PageBackLink fallback="/" />
        <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
          Điều khoản dịch vụ
        </h1>
        <p className="text-[16px] text-app-ink-muted">Cập nhật lần cuối {LAST_UPDATED}</p>
      </div>

      <div className="space-y-6 text-[15px] leading-[1.7] text-app-ink-soft">
        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            1. Phạm vi dịch vụ
          </h2>
          <p>Dear Our Future cung cấp nền tảng lập kế hoạch 12 tuần và phản tư cá nhân, bao gồm:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Đánh giá cân bằng cuộc sống và phân tích mục tiêu.</li>
            <li>Thiết lập mục tiêu SMART và kiểm tra tính khả thi.</li>
            <li>Lập kế hoạch 12 tuần với theo dõi tiến độ hàng tuần.</li>
            <li>Nhật ký phản tư và đánh giá cuối tuần.</li>
            <li>Đồng bộ dữ liệu giữa các thiết bị (yêu cầu tài khoản).</li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            2. Tài khoản và nghĩa vụ người dùng
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Bạn chịu trách nhiệm bảo mật thông tin đăng nhập tài khoản của mình.</li>
            <li>Không sử dụng dịch vụ cho mục đích bất hợp pháp hoặc gây hại cho người khác.</li>
            <li>Không tạo nhiều tài khoản để lạm dụng các ưu đãi hoặc khuyến mại.</li>
            <li>Nội dung bạn tạo trong ứng dụng (mục tiêu, nhật ký) thuộc quyền sở hữu của bạn.</li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            3. Quy tắc thanh toán
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-app-ink">Gói Plus:</strong> nâng cấp tính năng cao cấp cho chu kỳ 12
              tuần.
            </li>
            <li>
              Thanh toán qua nhà cung cấp thanh toán. Gói được kích hoạt sau khi hệ thống xác nhận giao dịch thành công.
            </li>
            <li id="refund" className="scroll-mt-24">
              <strong className="font-semibold text-app-ink">Hoàn tiền:</strong> yêu cầu hoàn tiền được xử lý thủ công
              qua support/admin, không tự động qua cổng thanh toán. Xem{" "}
              <Link to="/refund-policy" className="font-semibold text-app-accent hover:underline">
                Chính sách hoàn tiền
              </Link>{" "}
              hoặc liên hệ{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-app-accent hover:underline">
                {SUPPORT_EMAIL}
              </a>{" "}
              kèm mã đơn hàng.
            </li>
            <li>
              <strong className="font-semibold text-app-ink">Hủy gói:</strong> bạn có thể hủy gói Plus bất kỳ lúc nào.
              Tính năng Plus vẫn hoạt động đến hết chu kỳ đã thanh toán.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            4. Giới hạn trách nhiệm
          </h2>
          <p>
            Dear Our Future được cung cấp theo nguyên tắc &ldquo;nguyên trạng&rdquo; (as-is). Chúng tôi nỗ lực duy trì
            dịch vụ ổn định nhưng không đảm bảo dịch vụ hoạt động liên tục không gián đoạn. Chúng tôi không chịu trách
            nhiệm cho:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Mất dữ liệu do lỗi thiết bị, trình duyệt, hoặc do người dùng xóa dữ liệu cục bộ.</li>
            <li>Gián đoạn dịch vụ do bảo trì hoặc sự cố kỹ thuật.</li>
            <li>
              Kết quả thực tế từ việc áp dụng kế hoạch 12 tuần — ứng dụng là công cụ hỗ trợ, không phải cam kết kết quả.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            5. Thay đổi điều khoản
          </h2>
          <p>
            Chúng tôi có quyền cập nhật điều khoản dịch vụ này. Khi có thay đổi quan trọng, bạn sẽ được thông báo qua
            email hoặc thông báo trong ứng dụng. Việc tiếp tục sử dụng dịch vụ sau khi điều khoản được cập nhật đồng
            nghĩa với việc bạn chấp nhận các thay đổi.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">6. Liên hệ</h2>
          <p>
            Mọi câu hỏi về điều khoản dịch vụ, vui lòng liên hệ:{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-app-accent hover:underline">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </section>
      </div>
      </div>
    </article>
  );
}
