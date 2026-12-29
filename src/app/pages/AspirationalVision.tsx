import { Briefcase, Ellipsis, HeartPulse, Home, Sprout, Users, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { ScreenGuide } from "../components/ScreenGuide";
import { SCREEN_GUIDES } from "../components/screen-guides";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { getUserData, saveUserData } from "../utils/storage";
import type { AspirationalVisionArea } from "../utils/storage-types";

const LIFE_AREA_FIELDS: Array<{
  area: AspirationalVisionArea;
  label: string;
  icon: typeof HeartPulse;
  placeholder: string;
}> = [
  {
    area: "health",
    label: "Sức khỏe",
    icon: HeartPulse,
    placeholder: "Ví dụ: Ngủ đủ, chạy được 10 km, ít ốm vặt.",
  },
  {
    area: "career",
    label: "Sự nghiệp",
    icon: Briefcase,
    placeholder: "Ví dụ: Làm việc sâu, tạo ra sản phẩm có giá trị và giữ nhịp học hỏi.",
  },
  {
    area: "relationships",
    label: "Mối quan hệ",
    icon: Users,
    placeholder: "Ví dụ: Hiện diện hơn với những người quan trọng.",
  },
  {
    area: "finance",
    label: "Tài chính",
    icon: Wallet,
    placeholder: "Ví dụ: Có quỹ dự phòng và dòng tiền ổn định hơn.",
  },
  {
    area: "personal",
    label: "Phát triển bản thân",
    icon: Sprout,
    placeholder: "Ví dụ: Đọc, viết và luyện kỹ năng đều đặn.",
  },
  {
    area: "family",
    label: "Gia đình",
    icon: Home,
    placeholder: "Ví dụ: Có nhịp sống gia đình ấm và bền hơn.",
  },
  {
    area: "other",
    label: "Khác",
    icon: Ellipsis,
    placeholder: "Một mảng quan trọng khác trong 3 năm tới.",
  },
];

function createVisionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `vision_${crypto.randomUUID()}`;
  }
  return `vision_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function AspirationalVision() {
  const navigate = useNavigate();
  const storedVision = useMemo(() => getUserData().aspirationalVision, []);
  const [summary, setSummary] = useState(storedVision?.summary ?? "");
  const [horizonYears, setHorizonYears] = useState<3 | 5>(storedVision?.horizonYears ?? 3);
  const [statements, setStatements] = useState<Record<AspirationalVisionArea, string>>(() => {
    const entries = Object.fromEntries(LIFE_AREA_FIELDS.map(({ area }) => [area, ""])) as Record<
      AspirationalVisionArea,
      string
    >;
    for (const item of storedVision?.lifeAreas ?? []) {
      entries[item.area] = item.statement;
    }
    return entries;
  });
  const [expandedAreas, setExpandedAreas] = useState<Set<AspirationalVisionArea>>(() =>
    storedVision && storedVision.lifeAreas.length > 0 ? new Set() : new Set(["health"]),
  );
  const [showError, setShowError] = useState(false);

  const trimmedSummary = summary.trim();
  const lifeAreas = LIFE_AREA_FIELDS.map(({ area }) => ({
    area,
    statement: statements[area].trim(),
  })).filter((item) => item.statement.length > 0);
  const canSave = trimmedSummary.length >= 20 && lifeAreas.length > 0;

  const updateStatement = (area: AspirationalVisionArea, value: string) => {
    setStatements((previous) => ({
      ...previous,
      [area]: value,
    }));
  };

  const toggleArea = (area: AspirationalVisionArea) => {
    setExpandedAreas((previous) => {
      const next = new Set(previous);
      if (next.has(area)) {
        next.delete(area);
      } else {
        next.add(area);
      }
      return next;
    });
  };

  const handleSubmit = () => {
    if (!canSave) {
      setShowError(true);
      if (lifeAreas.length === 0) {
        setExpandedAreas((prev) => new Set(prev).add("health"));
      }
      return;
    }

    const data = getUserData();
    const now = new Date().toISOString();
    const previousVision = data.aspirationalVision;
    data.aspirationalVision = {
      id: previousVision?.id ?? createVisionId(),
      horizonYears,
      summary: trimmedSummary,
      lifeAreas,
      createdAt: previousVision?.createdAt ?? now,
      updatedAt: now,
    };
    saveUserData(data);
    toast.success(`Đã lưu tầm nhìn ${horizonYears} năm`, {
      description: "Bạn có thể quay lại sửa bất cứ lúc nào từ Trang chính.",
    });
    navigate("/");
  };

  return (
    <div className="mx-auto w-full max-w-[1192px] px-5 py-6 pb-16 lg:px-12 lg:py-8">
      <div className="max-w-[760px] space-y-7">
      <ScreenGuide {...SCREEN_GUIDES.aspirationalVision} autoOpen />

      <header className="space-y-1.5">
        <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
          Tầm nhìn {horizonYears} năm
        </h1>
        <p className="text-[16px] leading-relaxed text-app-ink-muted">
          Mỗi mục tiêu 12 tuần sẽ dựa vào bức tranh này.
        </p>
      </header>

      <section className="space-y-5" aria-label="Biểu mẫu tầm nhìn">
        {/* Summary textarea */}
        <div className="space-y-2">
          <label htmlFor="aspirational-summary" className="block text-[15px] font-semibold text-app-ink">
            {horizonYears === 5
              ? "Năm năm nữa, một ngày bình thường của bạn trông thế nào?"
              : "Ba năm nữa, một ngày bình thường của bạn trông thế nào?"}
          </label>
          <Textarea
            id="aspirational-summary"
            aria-label={`Tóm tắt tầm nhìn ${horizonYears} năm`}
            rows={4}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder="Viết 2 đến 4 câu về nơi bạn ở, việc bạn làm và những người bên cạnh"
            aria-invalid={showError && trimmedSummary.length < 20}
            aria-describedby={showError && trimmedSummary.length < 20 ? "aspirational-summary-error" : undefined}
            className="min-h-[116px] rounded-[var(--app-radius-control)] border-app-line bg-app-surface px-4 py-3 text-[15px] leading-relaxed text-app-ink placeholder:text-app-ink-muted focus-visible:border-app-accent focus-visible:ring-app-accent/30"
          />
          {showError && trimmedSummary.length < 20 ? (
            <p id="aspirational-summary-error" role="alert" className="text-[13px] font-medium text-app-status-error">
              Viết tóm tắt tầm nhìn rõ hơn (tối thiểu 20 ký tự) trước khi lưu.
            </p>
          ) : (
            <p className="text-[13px] text-app-ink-muted">Tối thiểu 20 ký tự</p>
          )}
        </div>

        {/* Horizon chips */}
        <div className="space-y-2">
          <p className="text-[15px] font-semibold text-app-ink">Khoảng thời gian</p>
          <div className="flex flex-wrap gap-2">
            {([3, 5] as const).map((year) => {
              const selected = horizonYears === year;
              return (
                <button
                  key={year}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setHorizonYears(year)}
                  className={`inline-flex h-10 items-center rounded-full border px-4 text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 ${
                    selected
                      ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                      : "border-app-line bg-app-surface text-app-ink hover:border-app-line-strong"
                  }`}
                >
                  {year} năm
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Per-area details grouped list */}
      <section className="space-y-3" aria-label="Thêm chi tiết cho từng mảng">
        <div>
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            Thêm chi tiết cho từng mảng
          </h2>
          <p className="mt-1 text-[14px] text-app-ink-muted">
            Chọn ít nhất một mảng, phần còn lại để sau cũng được.
          </p>
        </div>

        <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
          {LIFE_AREA_FIELDS.map(({ area, icon: Icon, label, placeholder }) => {
            const value = statements[area];
            const hasContent = value.trim().length > 0;
            const isExpanded = expandedAreas.has(area);

            return (
              <div key={area} className="px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-3.5">
                  <Icon className="size-5 shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-app-ink">{label}</p>
                    {!isExpanded && hasContent ? (
                      <p className="mt-0.5 line-clamp-2 text-[14px] text-app-ink-muted">{value.trim()}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleArea(area)}
                    aria-expanded={isExpanded}
                    className="inline-flex min-h-10 shrink-0 items-center px-2 text-[14px] font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  >
                    {isExpanded ? "Thu gọn" : hasContent ? "Sửa" : "Viết"}
                  </button>
                </div>

                {isExpanded ? (
                  <div className="mt-3 pl-0 sm:pl-8">
                    <label htmlFor={`aspirational-${area}`} className="sr-only">
                      {label}
                    </label>
                    <Textarea
                      id={`aspirational-${area}`}
                      aria-label={label}
                      rows={3}
                      value={value}
                      onChange={(event) => updateStatement(area, event.target.value)}
                      placeholder={placeholder}
                      className="rounded-[var(--app-radius-control)] border-app-line bg-app-bg px-3.5 py-2.5 text-[15px] leading-relaxed text-app-ink placeholder:text-app-ink-muted focus-visible:border-app-accent focus-visible:ring-app-accent/30"
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {showError && lifeAreas.length === 0 ? (
          <p role="alert" className="text-[13px] font-medium text-app-status-error">
            Điền ít nhất một mảng đời sống để tầm nhìn có điểm neo.
          </p>
        ) : null}
      </section>

      {/* Bottom sticky/inline action bar */}
      <div className="flex flex-col-reverse gap-3 border-t border-app-line pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={() => navigate("/")} className="w-full sm:w-auto">
          Để sau
        </Button>
        <Button type="button" size="lg" onClick={handleSubmit} className="w-full sm:w-auto">
          Lưu tầm nhìn
        </Button>
      </div>
      </div>
    </div>
  );
}
