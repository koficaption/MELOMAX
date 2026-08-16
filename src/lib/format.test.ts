import { describe, expect, it } from "vitest";
import { formatPrice, formatDate } from "@/lib/format";
import { computeTyreStatus, statusLabel, isAvailable } from "@/lib/inventory";
import { parseTyreCsv, toTyreCsv } from "@/lib/csv";
import { loginSchema, registerSchema, tyreSchema } from "@/lib/validations";

describe("formatPrice", () => {
  it("formats Ghana Cedi amounts professionally", () => {
    expect(formatPrice(850, "GHS")).toBe("GHS 850.00");
    expect(formatPrice("1120.5", "GHS")).toBe("GHS 1,120.50");
  });
});

describe("inventory status", () => {
  it("marks zero quantity as out of stock", () => {
    expect(computeTyreStatus(0, 5)).toBe("out_of_stock");
    expect(statusLabel("out_of_stock")).toBe("Out of Stock");
    expect(isAvailable("out_of_stock", 0)).toBe(false);
  });

  it("marks quantities at or below the threshold as low stock", () => {
    expect(computeTyreStatus(4, 5)).toBe("low_stock");
    expect(computeTyreStatus(5, 5)).toBe("low_stock");
  });

  it("marks quantities above the threshold as in stock", () => {
    expect(computeTyreStatus(6, 5)).toBe("in_stock");
    expect(isAvailable("in_stock", 6)).toBe(true);
  });
});

describe("csv import", () => {
  it("parses the documented tyre columns", () => {
    const csv = `Tyre Name,Brand,Model,Size,Category,Price,Stock Quantity,Description
MeloMax Touring,MeloMax,Comfort,205/55 R16,Passenger Car,850,12,Demo`;
    const { rows, errors } = parseTyreCsv(csv);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({
      name: "MeloMax Touring",
      brand: "MeloMax",
      size: "205/55 R16",
      category: "Passenger Car",
      price: 850,
      stock_quantity: 12,
    });
  });

  it("exports headers the importer understands", () => {
    const csv = toTyreCsv([
      {
        name: "Example",
        brand: "Brand",
        model: "Model",
        size: "205/55 R16",
        category: { name: "Passenger Car" },
        price: 850,
        stock_quantity: 3,
        description: "Note",
      },
    ]);
    expect(csv).toContain("Tyre Name");
    expect(csv).toContain("205/55 R16");
  });
});

describe("validation", () => {
  it("rejects mismatched registration passwords", () => {
    const result = registerSchema.safeParse({
      fullName: "Ama Mensah",
      email: "ama@example.com",
      phone: "+233200000000",
      password: "Secret123",
      confirmPassword: "Secret124",
    });
    expect(result.success).toBe(false);
  });

  it("requires a valid login email", () => {
    expect(loginSchema.safeParse({ email: "bad", password: "x" }).success).toBe(
      false,
    );
  });

  it("rejects invalid tyre prices", () => {
    const result = tyreSchema.safeParse({
      name: "Touring",
      brand: "MeloMax",
      size: "205/55 R16",
      category_id: 1,
      price: -10,
      stock_quantity: 1,
    });
    expect(result.success).toBe(false);
  });
});

describe("dates", () => {
  it("formats a valid date", () => {
    expect(formatDate("2026-08-16T12:00:00.000Z")).toContain("2026");
  });
});
