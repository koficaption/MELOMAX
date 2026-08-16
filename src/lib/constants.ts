export const COMPANY_NAME = "MeloMax Ventures";
export const DEFAULT_CURRENCY = "GHS";
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export const USER_ROLES = ["admin", "customer"] as const;
export const USER_STATUSES = ["active", "disabled"] as const;
export const TYRE_STATUSES = ["in_stock", "low_stock", "out_of_stock"] as const;

export const PUBLIC_ROUTES = [
  "/",
  "/login",
  "/register",
  "/admin/login",
  "/auth/callback",
];

export const AUTH_ROUTES = ["/login", "/register", "/admin/login"];
export const ADMIN_PREFIX = "/admin";
export const CUSTOMER_ROUTES = ["/catalogue", "/categories", "/account"];
