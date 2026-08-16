import Papa from "papaparse";

export const TYRE_CSV_COLUMNS = [
  "Tyre Name",
  "Brand",
  "Model",
  "Size",
  "Category",
  "Price",
  "Stock Quantity",
  "Description",
] as const;

export type TyreCsvRow = {
  name: string;
  brand: string;
  model: string;
  size: string;
  category: string;
  price: number;
  stock_quantity: number;
  description: string;
};

function pick(row: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    const match = Object.keys(row).find(
      (candidate) => candidate.trim().toLowerCase() === key.toLowerCase(),
    );
    if (match && row[match]?.trim()) return row[match].trim();
  }
  return "";
}

export function parseTyreCsv(text: string): {
  rows: TyreCsvRow[];
  errors: string[];
} {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });

  const errors: string[] = [];
  const rows: TyreCsvRow[] = [];

  if (parsed.errors.length) {
    errors.push("Unable to read the CSV file. Please check the format and try again.");
  }

  parsed.data.forEach((row, index) => {
    const name = pick(row, ["Tyre Name", "Name", "tyre_name"]);
    const brand = pick(row, ["Brand"]);
    const model = pick(row, ["Model"]);
    const size = pick(row, ["Size", "Tyre Size"]);
    const category = pick(row, ["Category"]);
    const priceRaw = pick(row, ["Price"]);
    const stockRaw = pick(row, ["Stock Quantity", "Stock"]);
    const description = pick(row, ["Description"]);
    const line = index + 2;

    if (!name || !brand || !size || !category || !priceRaw) {
      errors.push(`Row ${line}: name, brand, size, category and price are required.`);
      return;
    }

    const price = Number(priceRaw.replace(/,/g, ""));
    const stock_quantity = stockRaw ? Number(stockRaw.replace(/,/g, "")) : 0;

    if (!Number.isFinite(price) || price < 0) {
      errors.push(`Row ${line}: please enter a valid tyre price.`);
      return;
    }
    if (!Number.isInteger(stock_quantity) || stock_quantity < 0) {
      errors.push(`Row ${line}: stock quantity must be a whole number.`);
      return;
    }

    rows.push({
      name,
      brand,
      model,
      size,
      category,
      price,
      stock_quantity,
      description,
    });
  });

  return { rows, errors };
}

export function toTyreCsv(
  rows: Array<{
    name: string;
    brand: string | null;
    model: string | null;
    size: string;
    category?: { name: string } | null;
    price: number | string;
    stock_quantity: number;
    description: string | null;
  }>,
) {
  return Papa.unparse({
    fields: [...TYRE_CSV_COLUMNS],
    data: rows.map((row) => [
      row.name,
      row.brand ?? "",
      row.model ?? "",
      row.size,
      row.category?.name ?? "",
      Number(row.price).toFixed(2),
      row.stock_quantity,
      row.description ?? "",
    ]),
  });
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
