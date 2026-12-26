import { Link } from "react-router";
import { PageBackLink } from "../components/PageBackLink";

const SUPPORT_EMAIL = import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";

const LAST_UPDATED = "14/05/2026";

export function PrivacyPage() {
  return (
    <article className="mx-auto w-full max-w-[1192px] px-5 py-6 lg:px-12 lg:py-8">
      <div className="max-w-[760px] space-y-6">
      <div className="space-y-2">
        <PageBackLink fallback="/" />
        <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
          Chính sách bảo mật
        </h1>
        <p className="text-[16px] text-app-ink-muted">Cập nhật lần cuối {LAST_UPDATED}</p>
      </div>

      <div className="space-y-6 text-[15px] leading-[1.7] text-app-ink-soft">
        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            1. Dữ liệu chúng tôi thu thập
          </h2>
          <p>Khi bạn sử dụng Dear Our Future, chúng tôi có thể thu thập các loại dữ liệu sau:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-app-ink">Thông tin tài khoản:</strong> email, tên hiển thị mà bạn
              cung cấp khi đăng ký.
            </li>
            <li>
              <strong className="font-semibold text-app-ink">Dữ liệu kế hoạch 12 tuần:</strong> mục tiêu, nhiệm vụ, nhật
              ký phản tư, và các đánh giá cân bằng cuộc sống mà bạn tạo trong ứng dụng.
            </li>
            <li>
              <strong className="font-semibold text-app-ink">Dữ liệu thanh toán:</strong> thông tin đơn hàng, trạng thái
              giao dịch và trạng thái yêu cầu hoàn tiền. Khi bạn chủ động gửi yêu cầu hoàn tiền, chúng tôi lưu tài khoản
              ngân hàng nhận hoàn tiền để support xử lý chuyển khoản thủ công.
            </li>
            <li>
              <strong className="font-semibold text-app-ink">Dữ liệu kỹ thuật:</strong> thông tin trình duyệt, thiết bị
              nhằm đảm bảo dịch vụ hoạt động ổn định.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            2. Mục đích sử dụng
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Cung cấp và duy trì dịch vụ lập kế hoạch 12 tuần.</li>
            <li>Đồng bộ dữ liệu giữa các thiết bị khi bạn đăng nhập.</li>
            <li>Xử lý thanh toán, kích hoạt gói Plus và yêu cầu hoàn tiền thủ công theo chính sách.</li>
            <li>Cải thiện trải nghiệm người dùng và sửa lỗi kỹ thuật.</li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            3. Chia sẻ với bên thứ ba
          </h2>
          <p>
            Chúng tôi <strong className="font-semibold text-app-ink">không bán</strong> dữ liệu cá nhân của bạn. Dữ liệu
            chỉ được chia sẻ với:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-app-ink">Đăng nhập Google:</strong> xác thực đăng nhập.
            </li>
            <li>
              <strong className="font-semibold text-app-ink">Nhà cung cấp thanh toán:</strong> chỉ khi bạn thực hiện giao
              dịch nâng cấp gói.
            </li>
            <li>
              <strong className="font-semibold text-app-ink">Dịch vụ giám sát lỗi (Sentry):</strong> thu thập báo cáo lỗi
              kỹ thuật (không chứa nội dung cá nhân).
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            4. Quyền của bạn
          </h2>
          <p>Bạn có quyền:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-app-ink">Xuất dữ liệu:</strong> tải toàn bộ dữ liệu của bạn từ trang{" "}
              <Link to="/settings" className="font-semibold text-app-accent hover:underline">
                Cài đặt
              </Link>
              .
            </li>
            <li>
              <strong className="font-semibold text-app-ink">Xóa tài khoản:</strong> yêu cầu xóa toàn bộ dữ liệu tại
              trang{" "}
              <Link to="/settings" className="font-semibold text-app-accent hover:underline">
                Cài đặt
              </Link>
              . Sau khi xóa, dữ liệu không thể khôi phục.
            </li>
            <li>
              <strong className="font-semibold text-app-ink">Chỉnh sửa thông tin:</strong> cập nhật tên hiển thị và email
              trong cài đặt tài khoản.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            5. Bảo mật dữ liệu
          </h2>
          <p>
            Chúng tôi sử dụng mã hóa SSL/TLS cho mọi kết nối, và dữ liệu được lưu trữ trên hạ tầng đám mây có tiêu chuẩn
            bảo mật cao. Tuy nhiên, không hệ thống nào đảm bảo an toàn tuyệt đối — vui lòng bảo vệ mật khẩu tài khoản
            của bạn.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">6. Liên hệ</h2>
          <p>
            Nếu bạn có câu hỏi về chính sách bảo mật, vui lòng liên hệ qua email:{" "}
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
