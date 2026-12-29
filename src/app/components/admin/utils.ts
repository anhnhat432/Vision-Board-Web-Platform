/**
 * Shared formatting / error helpers used by the admin pages.
 * Extracted to avoid duplicating logic across Dashboard / Orders / Payments / Refunds.
 */

export const ADMIN_LOAD_TIMEOUT_MS = 18_000;

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const raw = (error as { message?: unknown }).message;
    if (typeof raw === "string" && raw.trim()) {
      const trimmed = raw.trim();
      const httpMatch = /^(?:Error:\s*)?HTTP\s+(\d{3})(?:\s*[:\-–]\s*(.*))?$/i.exec(trimmed);
      if (httpMatch) {
        const status = Number(httpMatch[1]);
        const detail = httpMatch[2]?.trim();
        if (detail && !/^HTTP\s+\d{3}$/i.test(detail)) return detail;
        if (status === 503) return "Máy chủ tạm thời không phản hồi (503). Vui lòng thử lại.";
        if (status === 404) return "Không tìm thấy dữ liệu yêu cầu (404).";
        if (status === 401 || status === 403)
          return "Phiên quản trị không hợp lệ hoặc thiếu quyền truy cập.";
        return `${fallback} (Mã lỗi ${status})`;
      }
      if (/^(?:TypeError:\s*)?(?:Failed to fetch|NetworkError|Load failed)/i.test(trimmed)) {
        return "Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.";
      }
      return trimmed;
    }
  }
  return fallback;
}

export function formatProviderName(provider: string | undefined | null): string {
  const normalized = (provider ?? "").trim().toLowerCase();
  if (!normalized) return "Chưa cấu hình";
  if (normalized === "payos") return "PayOS";
  if (normalized === "casso") return "Casso";
  if (normalized === "resend") return "Resend";
  if (normalized === "smtp") return "SMTP";
  if (normalized === "manual") return "Thủ công";
  return provider?.trim() || "Chưa cấu hình";
}

export function formatPlanLabel(planCode: string | undefined | null): string {
  const normalized = (planCode ?? "").trim().toUpperCase();
  if (normalized === "PLUS") return "Plus";
  if (normalized === "FREE") return "Miễn phí";
  return planCode?.trim() || "Miễn phí";
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return "Chưa có";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatVnd(value: number): string {
  return `${value.toLocaleString("vi-VN")}đ`;
}

export function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      reject(new Error(message));
    }, timeoutMs);

    promise
      .then(resolve)
      .catch(reject)
      .finally(() => window.clearTimeout(timeoutId));
  });
}
