import { DEFAULT_CURRENCY } from "@/lib/constants";

export function formatPrice(
  amount: number | string | null | undefined,
  currency = DEFAULT_CURRENCY,
): string {
  const value = typeof amount === "string" ? Number(amount) : amount ?? 0;
  if (!Number.isFinite(value)) return `${currency} 0.00`;

  const formatted = new Intl.NumberFormat("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

  return `${currency} ${formatted}`;
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return { date: "—", time: "—" };
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return { date: "—", time: "—" };
  return {
    date: new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date),
    time: new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date),
  };
}

export function formatPhone(phone: string | null | undefined) {
  return phone?.trim() ? phone.trim() : "—";
}
