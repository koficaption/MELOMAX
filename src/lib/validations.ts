import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Please enter your full name."),
    email: z.string().trim().email("Please enter a valid email address."),
    phone: z
      .string()
      .trim()
      .min(8, "Please enter a valid phone number.")
      .max(20, "Please enter a valid phone number."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .regex(/[A-Za-z]/, "Password must include a letter.")
      .regex(/[0-9]/, "Password must include a number."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const tyreSchema = z.object({
  name: z.string().trim().min(2, "Please enter a tyre name."),
  brand: z.string().trim().min(1, "Please enter a brand."),
  model: z.string().trim().optional().or(z.literal("")),
  size: z.string().trim().min(2, "Please enter a tyre size."),
  category_id: z.coerce.number().int().positive("Please select a category."),
  price: z.coerce
    .number({ error: "Please enter a valid tyre price." })
    .positive("Please enter a valid tyre price."),
  stock_quantity: z.coerce
    .number({ error: "Please enter a valid stock quantity." })
    .int("Stock quantity must be a whole number.")
    .min(0, "Stock quantity cannot be negative."),
  description: z.string().trim().optional().or(z.literal("")),
  image_url: z.string().trim().optional().or(z.literal("")),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Please enter a category name."),
  description: z.string().trim().optional().or(z.literal("")),
});

export const settingsSchema = z.object({
  company_name: z.string().trim().min(2, "Company name is required."),
  contact_email: z
    .string()
    .trim()
    .email("Please enter a valid contact email.")
    .optional()
    .or(z.literal("")),
  contact_phone: z.string().trim().optional().or(z.literal("")),
  contact_address: z.string().trim().optional().or(z.literal("")),
  currency: z.string().trim().min(1, "Currency is required."),
  low_stock_threshold: z.coerce
    .number()
    .int()
    .min(0, "Low-stock threshold cannot be negative."),
  company_logo_url: z.string().trim().optional().or(z.literal("")),
});

export const accountSchema = z.object({
  full_name: z.string().trim().min(2, "Please enter your full name."),
  phone: z.string().trim().min(8, "Please enter a valid phone number."),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type TyreInput = z.infer<typeof tyreSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
