import { useEffect, useRef, useState } from "react";

export interface NotesFieldValue {
  keywords: string[];
  note: string;
}

export interface NotesFieldProps {
  value: NotesFieldValue;
  onChange: (next: NotesFieldValue) => void;
  /** Optional live raw string notification so submit handlers can parse without requiring blur first. */
  onKeywordsRawChange?: (raw: string) => void;
}

export function parseKeywordsInput(raw: string): string[] {
  return raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

const fieldClass =
  "h-12 w-full rounded-control border border-app-line bg-app-surface px-4 text-[15px] text-app-ink outline-none transition placeholder:text-app-ink-muted focus:border-app-accent focus:ring-2 focus:ring-app-accent/25";

export function NotesField({ value, onChange, onKeywordsRawChange }: NotesFieldProps) {
  const [keywordsText, setKeywordsText] = useState(() => value.keywords.join(", "));
  const lastCommittedKeyRef = useRef(value.keywords.join(", "));

  useEffect(() => {
    const incomingJoined = value.keywords.join(", ");
    if (incomingJoined !== lastCommittedKeyRef.current) {
      lastCommittedKeyRef.current = incomingJoined;
      setKeywordsText(incomingJoined);
    }
  }, [value.keywords]);

  const commitKeywords = (raw: string) => {
    const parsed = parseKeywordsInput(raw);
    lastCommittedKeyRef.current = parsed.join(", ");
    onChange({
      ...value,
      keywords: parsed,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="order-keywords" className="mb-1.5 block text-[14px] font-semibold text-app-ink">
          Từ khóa in lên kit <span className="font-normal text-app-ink-muted">(không bắt buộc)</span>
        </label>
        <input
          id="order-keywords"
          type="text"
          placeholder="Ví dụ: Tập trung, Bình an"
          className={fieldClass}
          value={keywordsText}
          onChange={(e) => {
            const nextRaw = e.target.value;
            setKeywordsText(nextRaw);
            onKeywordsRawChange?.(nextRaw);
          }}
          onBlur={() => commitKeywords(keywordsText)}
        />
      </div>
      <div>
        <label htmlFor="order-note" className="mb-1.5 block text-[14px] font-semibold text-app-ink">
          Ghi chú cho shop <span className="font-normal text-app-ink-muted">(không bắt buộc)</span>
        </label>
        <textarea
          id="order-note"
          rows={3}
          placeholder="Giờ nhận hàng, lời nhắn"
          className="w-full rounded-control border border-app-line bg-app-surface px-4 py-3 text-[15px] text-app-ink outline-none transition placeholder:text-app-ink-muted focus:border-app-accent focus:ring-2 focus:ring-app-accent/25"
          value={value.note}
          onChange={(e) => onChange({ ...value, note: e.target.value })}
        />
      </div>
    </div>
  );
}
