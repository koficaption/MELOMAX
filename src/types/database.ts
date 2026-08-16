export type UserRole = "admin" | "customer";
export type UserStatus = "active" | "disabled";
export type TyreStatus = "in_stock" | "low_stock" | "out_of_stock";

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type Tyre = {
  id: number;
  name: string;
  brand: string;
  model: string | null;
  size: string;
  category_id: number;
  price: number | string;
  stock_quantity: number;
  description: string | null;
  image_url: string | null;
  status: TyreStatus;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  category?: Category | null;
};

export type Settings = {
  id: number;
  company_name: string;
  company_logo_url: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  contact_address: string | null;
  currency: string;
  low_stock_threshold: number;
  created_at: string;
  updated_at: string;
};

export type ActivityLog = {
  id: number;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  item_name: string | null;
  created_at: string;
  actor?: Pick<Profile, "full_name" | "email"> | null;
};

export type Database = {
  public: {
    Tables: {
      users: { Row: Profile };
      categories: { Row: Category };
      tyres: { Row: Tyre };
      settings: { Row: Settings };
      activity_logs: { Row: ActivityLog };
    };
  };
};
