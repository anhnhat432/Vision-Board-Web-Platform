import { Check, HelpCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/app/components/ui/button";

interface StoicQuote {
  quote: string;
  author: string;
  question: string;
}

const STOIC_QUOTES: StoicQuote[] = [
  {
    quote: "Chúng ta thường đau khổ trong tưởng tượng nhiều hơn là trong thực tế.",
    author: "Seneca",
    question: "Nỗi lo sợ nào đang bị phóng đại trong tâm trí bạn hôm nay? Hãy gọi tên và đối diện với nó.",
  },
  {
    quote:
      "Bạn có quyền kiểm soát tâm trí của mình, không phải các sự kiện bên ngoài. Hãy nhận ra điều này, và bạn sẽ tìm thấy sức mạnh.",
    author: "Marcus Aurelius",
    question:
      "Sự việc nào đang nằm ngoài tầm kiểm soát của bạn? Bạn sẽ tập trung năng lượng vào điều gì bạn có thể kiểm soát?",
  },
  {
    quote: "Không phải những gì xảy ra với bạn, mà là cách bạn phản ứng với nó mới là điều quan trọng.",
    author: "Epictetus",
    question: "Có sự việc không như ý nào xảy ra gần đây? Bạn sẽ chọn phản ứng chánh niệm với nó thế nào?",
  },
  {
    quote: "Trở ngại cản đường sẽ trở thành con đường. Dưới mọi khó khăn luôn ẩn chứa một cơ hội.",
    author: "Marcus Aurelius",
    question: "Trở ngại lớn nhất của bạn hôm nay là gì? Bạn có thể chuyển hóa nó thành cơ hội học hỏi nào?",
  },
  {
    quote: "Tài sản lớn nhất của con người là biết hài lòng với những gì mình đang có.",
    author: "Seneca",
    question: "Hãy ghi nhanh 3 điều giản dị xung quanh khiến bạn cảm thấy trân trọng và biết ơn ngày hôm nay.",
  },
  {
    quote: "Hãy coi mỗi ngày mới là một cuộc đời độc lập và trọn vẹn.",
    author: "Seneca",
    question: "Nếu hôm nay là ngày duy nhất để sống ý nghĩa, bạn muốn dành trọn vẹn sự tập trung cho điều gì?",
  },
  {
    quote: "Bất cứ nơi nào có con người, ở đó có cơ hội cho sự tử tế.",
    author: "Seneca",
    question: "Hôm nay bạn có thể trao đi một hành động tử tế hay sự thấu hiểu nhỏ bé nào cho ai đó không?",
  },
  {
    quote: "Hạnh phúc của cuộc đời phụ thuộc vào chất lượng của những suy nghĩ trong tâm trí bạn.",
    author: "Marcus Aurelius",
    question: "Suy nghĩ nào đang chiếm lĩnh đầu óc bạn nhiều nhất? Nó mang lại sự bình an hay xáo động?",
  },
];

function SunriseGlyph() {
  return (
    <svg
      width="132"
      height="78"
      viewBox="0 0 132 78"
      fill="none"
      stroke="#F2CE4B"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((ray) => {
        const t = (Math.PI * (ray + 0.5)) / 12;
        const c = Math.cos(t);
        const n = Math.sin(t);
        const len = ray === 2 ? 62 : 54;
        return (
          <path
            key={`ray-${ray}`}
            d={`M${(66 - c * 38).toFixed(1)} ${(72 - n * 38).toFixed(1)}L${(66 - c * len).toFixed(1)} ${(72 - n * len).toFixed(1)}`}
          />
        );
      })}
      <path d="M42 72a24 24 0 0 1 48 0M6 72h120" />
    </svg>
  );
}

export function DailyStoicCard() {
  const [isFlipped, setIsFlipped] = useState(false);
  const [reflection, setReflection] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [currentQuote, setCurrentQuote] = useState<StoicQuote>(STOIC_QUOTES[0]);
  const [dateKey, setDateKey] = useState("");

  useEffect(() => {
    const today = new Date();
    const tzOffset = today.getTimezoneOffset() * 60000;
    const localISODate = new Date(today.getTime() - tzOffset).toISOString().split("T")[0];
    setDateKey(localISODate);

    const seed = localISODate.split("-").reduce((acc, val) => acc + Number.parseInt(val, 10), 0);
    setCurrentQuote(STOIC_QUOTES[seed % STOIC_QUOTES.length]);

    const savedData = localStorage.getItem(`daily_stoic_reflection_${localISODate}`);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setReflection(parsed.reflection || "");
        setIsFlipped(true);
        setIsSaved(true);
      } catch {
        /* ignore corrupted entry */
      }
    }
  }, []);

  const handleFlip = () => {
    if (!isFlipped) setIsFlipped(true);
  };

  const handleSave = () => {
    if (!reflection.trim()) return;
    localStorage.setItem(
      `daily_stoic_reflection_${dateKey}`,
      JSON.stringify({
        date: dateKey,
        quote: currentQuote.quote,
        author: currentQuote.author,
        reflection: reflection.trim(),
      }),
    );
    setIsSaved(true);
  };

  if (!isFlipped) {
    return (
      <div className="flex h-full min-h-[280px] flex-col items-center justify-between gap-4 rounded-[16px] bg-[#17150F] p-6 text-center text-white lg:py-8">
        <SunriseGlyph />

        <div>
          <h2 className="font-serif text-[20px] font-bold leading-[1.3] text-white lg:text-[22px]">
            Lá bài trí tuệ
          </h2>
          <p className="mt-1.5 max-w-[300px] text-[15px] leading-[1.5] text-[#CFC9B8]">
            Mỗi ngày một câu nói của các triết gia khắc kỷ và một câu hỏi để bạn suy ngẫm.
          </p>
        </div>

        <button
          type="button"
          onClick={handleFlip}
          className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#8A7330] bg-transparent px-4 text-[15px] font-semibold text-[#F2CE4B] transition-colors hover:bg-[#8A7330]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2CE4B]/50"
        >
          Lật lá bài hôm nay
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between gap-4 rounded-[16px] border border-app-line bg-app-surface p-5 text-app-ink lg:p-6">
      <div className="flex items-center justify-between border-b border-app-line pb-3">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-app-ink-muted">
          <HelpCircle className="size-4 text-app-accent" aria-hidden="true" />
          Suy ngẫm hôm nay
        </span>
        {isSaved ? (
          <span className="inline-flex items-center gap-1 rounded-[6px] bg-app-accent-soft px-2 py-0.5 text-[12px] font-semibold text-app-accent">
            <Check className="size-3.5" aria-hidden="true" />
            Đã lưu
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-3">
        <blockquote className="font-serif text-[17px] leading-[1.45] text-app-ink">
          “{currentQuote.quote}”
        </blockquote>
        <p className="text-[13px] font-semibold text-app-accent">— {currentQuote.author}</p>

        <div className="border-t border-app-line pt-3">
          <p className="mb-2 text-[14px] font-medium text-app-ink">{currentQuote.question}</p>
          <textarea
            value={reflection}
            onChange={(e) => {
              setReflection(e.target.value);
              if (isSaved) setIsSaved(false);
            }}
            placeholder="Ghi lại suy ngẫm của bạn..."
            className="h-24 w-full resize-none rounded-[10px] border border-app-line bg-app-bg-subtle p-3 text-[14px] text-app-ink placeholder:text-app-ink-muted focus:border-app-accent focus:outline-none"
          />
        </div>
      </div>

      <Button type="button" size="sm" onClick={handleSave} disabled={!reflection.trim() || isSaved} className="w-full">
        {isSaved ? "Đã lưu suy ngẫm" : "Lưu suy ngẫm"}
      </Button>
    </div>
  );
}
