import { cn } from "@/lib/cn";
import { statusLabel } from "@/lib/inventory";
import type { TyreStatus, UserStatus } from "@/types/database";

export function Badge({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: TyreStatus | string }) {
  const styles: Record<string, string> = {
    in_stock: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
    low_stock: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
    out_of_stock: "bg-rose-50 text-rose-800 ring-1 ring-rose-200",
  };

  return (
    <Badge className={styles[status] ?? "bg-slate-100 text-slate-700"}>
      <span
        className={cn(
          "mr-1.5 h-1.5 w-1.5 rounded-full",
          status === "in_stock" && "bg-emerald-500",
          status === "low_stock" && "bg-amber-500",
          status === "out_of_stock" && "bg-rose-500",
        )}
      />
      {statusLabel(status)}
    </Badge>
  );
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return (
    <Badge
      className={
        status === "active"
          ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
          : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
      }
    >
      {status === "active" ? "Active" : "Disabled"}
    </Badge>
  );
}

export function SampleBadge() {
  return (
    <Badge className="bg-slate-800 text-amber-200 ring-1 ring-slate-700">
      SAMPLE
    </Badge>
  );
}
