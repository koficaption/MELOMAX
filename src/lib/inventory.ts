import { DEFAULT_LOW_STOCK_THRESHOLD } from "@/lib/constants";
import type { TyreStatus } from "@/types/database";

export function computeTyreStatus(
  stockQuantity: number,
  lowStockThreshold = DEFAULT_LOW_STOCK_THRESHOLD,
): TyreStatus {
  if (stockQuantity <= 0) return "out_of_stock";
  if (stockQuantity <= lowStockThreshold) return "low_stock";
  return "in_stock";
}

export function statusLabel(status: TyreStatus | string) {
  switch (status) {
    case "in_stock":
      return "In Stock";
    case "low_stock":
      return "Low Stock";
    case "out_of_stock":
      return "Out of Stock";
    default:
      return "Unknown";
  }
}

export function isAvailable(status: TyreStatus | string, stockQuantity: number) {
  return status !== "out_of_stock" && stockQuantity > 0;
}
