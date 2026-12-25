import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { PageBackLink } from "../components/PageBackLink";
import { SCREEN_GUIDES } from "../components/screen-guides";
import { OwlBadge } from "../components/shared/MascotArtwork";
import { Button } from "../components/ui/button";

const SUPPORT_EMAIL = import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";

interface HelpGuideItem {
  id: string;
  title: string;
  summary: string;
  steps: { label?: string; text: string }[];
  tip?: string;
  cta?: { label: string; to: string };
}

const ORDERED_FLOW_GUIDES: HelpGuideItem[] = [
  {
    id: "wheel-of-life",
    title: "Cân bằng cuộc sống",
    summary: "Chấm 8 mảng để biết mảng nào cần ưu tiên",
    steps: SCREEN_GUIDES.lifeBalance.steps,
    tip: SCREEN_GUIDES.lifeBalance.tip,
    cta: { label: "Mở Cân bằng cuộc sống", to: "/life-balance" },
  },
  {
    id: "life-insight",
    title: "Chọn trọng tâm",
    summary: "Giữ một mảng cho 12 tuần",
    steps: SCREEN_GUIDES.lifeInsight.steps,
    tip: SCREEN_GUIDES.lifeInsight.tip,
    cta: { label: "Chọn trọng tâm", to: "/life-insight" },
  },
  {
    id: "smart-goals",
    title: "Viết mục tiêu",
    summary: "Kết quả, con số, thời gian và lý do",
    steps: SCREEN_GUIDES.smartGoal.steps,
    tip: SCREEN_GUIDES.smartGoal.tip,
    cta: { label: "Viết mục tiêu SMART", to: "/smart-goal-setup" },
  },
  {
    id: "feasibility-check",
    title: "Kiểm tra khả thi",
    summary: "Xem mục tiêu có vừa sức",
    steps: SCREEN_GUIDES.feasibility.steps,
    tip: SCREEN_GUIDES.feasibility.tip,
    cta: { label: "Kiểm tra khả thi", to: "/feasibility" },
  },
  {
    id: "twelve-week-roadmap",
    title: "Lập kế hoạch",
    summary: "Chọn 2 đến 3 việc lặp lại mỗi tuần",
    steps: SCREEN_GUIDES.twelveWeekSetup.steps,
    tip: SCREEN_GUIDES.twelveWeekSetup.tip,
    cta: { label: "Lập kế hoạch 12 tuần", to: "/12-week-setup" },
  },
  {
    id: "weekly-progress",
    title: "Làm và nhìn lại",
    summary: "Mở Trang chính mỗi sáng, đánh giá cuối tuần",
    steps: SCREEN_GUIDES.twelveWeekSystem.steps,
    tip: SCREEN_GUIDES.twelveWeekSystem.tip,
    cta: { label: "Mở hệ thống 12 tuần", to: "/12-week-system" },
  },
];

const OTHER_TOPICS: HelpGuideItem[] = [
  {
    id: "aspirational-vision",
    title: "Tầm nhìn 3 năm",
    summary: "Bức tranh dài hạn làm điểm tựa cho mục tiêu 12 tuần",
    steps: SCREEN_GUIDES.aspirationalVision.steps,
    tip: SCREEN_GUIDES.aspirationalVision.tip,
    cta: { label: "Viết tầm nhìn", to: "/vision" },
  },
  {
    id: "vision-board-editor",
    title: "Vision board",
    summary: "Ghép ảnh và câu nói neo cảm hứng cho chu kỳ",
    steps: SCREEN_GUIDES.visionBoardEditor.steps,
    tip: SCREEN_GUIDES.visionBoardEditor.tip,
    cta: { label: "Tạo Vision board", to: "/vision-board" },
  },
  {
    id: "vision-board-gallery",
    title: "Thư viện Vision board",
    summary: "Lưu và xem lại các bảng tầm nhìn theo từng năm",
    steps: SCREEN_GUIDES.visionBoardGallery.steps,
    tip: SCREEN_GUIDES.visionBoardGallery.tip,
    cta: { label: "Mở thư viện", to: "/gallery" },
  },
  {
    id: "reflection-journal",
    title: "Nhật ký",
    summary: "Ghi lại điều học được và cảm xúc sau mỗi ngày hoặc tuần",
    steps: SCREEN_GUIDES.reflectionJournal.steps,
    tip: SCREEN_GUIDES.reflectionJournal.tip,
    cta: { label: "Mở nhật ký", to: "/journal" },
  },
  {
    id: "settings-guide",
    title: "Dữ liệu và tài khoản",
    summary: "Xuất dữ liệu, kiểm tra đồng bộ, đổi giao diện hoặc xóa dữ liệu",
    steps: SCREEN_GUIDES.settings.steps,
    tip: SCREEN_GUIDES.settings.tip,
    cta: { label: "Mở Cài đặt", to: "/settings" },
  },
  {
    id: "billing-and-kit",
    title: "Gói Plus và thanh toán",
    summary: "So sánh gói, nâng cấp, hoàn tiền và hỏi đáp thanh toán",
    steps: SCREEN_GUIDES.billingPlan.steps,
    tip: SCREEN_GUIDES.billingPlan.tip,
    cta: { label: "Xem Hỏi đáp thanh toán", to: "/billing/faq" },
  },
];

const FAQ_ITEMS: { question: string; answer: string; link?: string; linkLabel?: string }[] = [
  {
    question: "Tôi nên làm gì đầu tiên?",
    answer:
      "Chấm điểm Cân bằng cuộc sống trước. Ứng dụng sẽ gợi ý trọng tâm từ đó để bạn viết mục tiêu sát thực tế.",
  },
  {
    question: "Có bắt buộc đăng nhập không?",
    answer:
      "Bạn vẫn dùng được các bước cơ bản trên thiết bị này. Đăng nhập giúp đồng bộ và giữ dữ liệu liền mạch giữa nhiều thiết bị.",
  },
  {
    question: "Kế hoạch 12 tuần là gì?",
    answer:
      "Là cách lập kế hoạch trong 12 tuần thay vì cả năm, để mỗi tuần đều có hành động cụ thể và dễ giữ nhịp.",
  },
  {
    question: "Mất mạng thì dữ liệu có mất không?",
    answer: "Không. Dữ liệu được lưu trên thiết bị trước, và sẽ tự đồng bộ lên tài khoản khi có mạng trở lại.",
  },
  {
    question: "Tôi cần thêm trợ giúp về thanh toán?",
    answer: "Xem trang Hỏi đáp thanh toán hoặc liên hệ email hỗ trợ kèm mã đơn hàng.",
    link: "/billing/faq",
    linkLabel: "Hỏi đáp thanh toán",
  },
];

export function HelpCenterPage() {
  const [openGuideId, setOpenGuideId] = useState<string | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const toggleGuide = (id: string) => {
    setOpenGuideId((current) => (current === id ? null : id));
  };

  const handleOpenOwl = () => {
    window.dispatchEvent(new CustomEvent("assistant:open"));
  };

  return (
    <article className="mx-auto w-full max-w-[1192px] space-y-7 px-5 py-6 lg:px-12 lg:py-8">
      <div className="space-y-2">
        <PageBackLink fallback="/" />
        <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
          Trợ giúp
        </h1>
        <p className="text-[16px] leading-relaxed text-app-ink-muted">
          Hướng dẫn ngắn cho từng bước và các câu hỏi hay gặp.
        </p>
      </div>

      {/* Section 1: Đi theo thứ tự này */}
      <section className="space-y-3" aria-label="Đi theo thứ tự này">
        <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
          Đi theo thứ tự này
        </h2>
        <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
          {ORDERED_FLOW_GUIDES.map((guide, index) => {
            const isOpen = openGuideId === guide.id;
            return (
              <div key={guide.id} id={guide.id} className="scroll-mt-24">
                <button
                  type="button"
                  onClick={() => toggleGuide(guide.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-[72px] w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
                >
                  <span className="w-5 shrink-0 font-serif text-[20px] font-bold text-app-ink-muted">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-app-ink">{guide.title}</p>
                    <p className="mt-0.5 text-[14px] text-app-ink-muted">{guide.summary}</p>
                  </div>
                  <ChevronRight
                    className={`size-5 shrink-0 text-app-ink-muted transition-transform duration-150 ${
                      isOpen ? "rotate-90" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen ? (
                  <div className="space-y-3 border-t border-app-line bg-app-bg-subtle/60 px-5 py-4 pl-12 sm:pl-14">
                    <ol className="space-y-2 text-[14px] leading-relaxed text-app-ink-soft">
                      {guide.steps.map((step, stepIndex) => (
                        <li key={`${guide.id}-${step.text}`} className="flex gap-2.5">
                          <span className="font-semibold text-app-accent">{stepIndex + 1}.</span>
                          <span>
                            {step.label ? <strong className="font-semibold text-app-ink">{step.label} </strong> : null}
                            {step.text}
                          </span>
                        </li>
                      ))}
                    </ol>
                    {guide.tip ? (
                      <p className="rounded-[10px] border border-app-line bg-app-surface px-3.5 py-2.5 text-[13px] leading-relaxed text-app-ink-soft">
                        <strong className="font-semibold text-app-ink">Mẹo: </strong>
                        {guide.tip}
                      </p>
                    ) : null}
                    {guide.cta ? (
                      <Link
                        to={guide.cta.to}
                        className="inline-flex h-10 items-center justify-center rounded-[var(--app-radius-control)] bg-app-accent px-4 text-[14px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                      >
                        {guide.cta.label}
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: 2 columns — FAQ + Other topics */}
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 space-y-3" aria-label="Câu hỏi thường gặp">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            Câu hỏi thường gặp
          </h2>
          <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex((current) => (current === idx ? null : idx))}
                    aria-expanded={isOpen}
                    className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
                  >
                    <span className="text-[15px] font-semibold text-app-ink">{item.question}</span>
                    <ChevronDown
                      className={`size-5 shrink-0 text-app-ink-muted transition-transform duration-150 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen ? (
                    <div className="px-4 pb-4 text-[14px] leading-relaxed text-app-ink-muted sm:px-5">
                      {item.answer}
                      {item.link ? (
                        <>
                          {" "}
                          <Link to={item.link} className="font-semibold text-app-accent hover:underline">
                            {item.linkLabel}
                          </Link>
                          .
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Other topics */}
        <section className="space-y-3" aria-label="Chủ đề khác">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">Chủ đề khác</h2>
          <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
            {OTHER_TOPICS.map((topic) => {
              const isOpen = openGuideId === topic.id;
              return (
                <div key={topic.id} id={topic.id} className="scroll-mt-24">
                  <button
                    type="button"
                    onClick={() => toggleGuide(topic.id)}
                    aria-expanded={isOpen}
                    className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
                  >
                    <span className="text-[15px] font-semibold text-app-ink">{topic.title}</span>
                    <ChevronRight
                      className={`size-5 shrink-0 text-app-ink-muted transition-transform duration-150 ${
                        isOpen ? "rotate-90" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen ? (
                    <div className="space-y-3 border-t border-app-line bg-app-bg-subtle/60 px-4 py-3.5 sm:px-5">
                      <p className="text-[14px] text-app-ink-muted">{topic.summary}</p>
                      <ol className="space-y-1.5 text-[14px] leading-relaxed text-app-ink-soft">
                        {topic.steps.map((step, stepIndex) => (
                          <li key={`${topic.id}-${step.text}`} className="flex gap-2">
                            <span className="font-semibold text-app-accent">{stepIndex + 1}.</span>
                            <span>
                              {step.label ? (
                                <strong className="font-semibold text-app-ink">{step.label} </strong>
                              ) : null}
                              {step.text}
                            </span>
                          </li>
                        ))}
                      </ol>
                      {topic.cta ? (
                        <Link
                          to={topic.cta.to}
                          className="inline-flex h-10 items-center justify-center rounded-[var(--app-radius-control)] bg-app-accent px-4 text-[14px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                        >
                          {topic.cta.label}
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
            <Link
              to="/order"
              className="flex min-h-[58px] items-center justify-between gap-3 px-4 py-3.5 text-[15px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
            >
              <span>Đơn kit</span>
              <ChevronRight className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom Cú note strip */}
      <div className="flex flex-col items-start gap-3.5 rounded-card bg-app-accent-soft px-4 py-4 sm:flex-row sm:items-center sm:px-5">
        <OwlBadge size={48} className="shrink-0" />
        <p className="flex-1 text-[15px] leading-relaxed text-app-ink">
          <strong className="font-semibold">Chưa rõ khái niệm nào?</strong> Hỏi Cú, ví dụ “SMART là gì?”. Việc về tài
          khoản hoặc thanh toán thì viết cho{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-app-accent hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
        <Button type="button" variant="outline" size="sm" onClick={handleOpenOwl} className="shrink-0 bg-app-surface">
          Hỏi Cú
        </Button>
      </div>
    </article>
  );
}
