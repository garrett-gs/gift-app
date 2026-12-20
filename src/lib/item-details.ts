import { CLOTHING_SIZES, ITEM_CATEGORIES, SHOE_SIZES } from "@/lib/constants";

type DetailField = { label: string; options?: readonly string[]; placeholder?: string };

// What to ask for once a category is picked
export const CATEGORY_FIELDS: Record<string, DetailField[]> = {
  clothing: [
    { label: "Size", options: CLOTHING_SIZES, placeholder: "Or type it, like 32x34" },
    { label: "Color", placeholder: "e.g., Navy" },
  ],
  shoes: [
    { label: "Size", options: SHOE_SIZES, placeholder: "Or type it, like 4Y" },
    { label: "Width", options: ["Regular", "Wide", "Extra Wide"] },
    { label: "Color", placeholder: "e.g., Black and white" },
  ],
  electronics: [
    { label: "Model", placeholder: "e.g., 256 GB" },
    { label: "Color", placeholder: "e.g., Silver" },
  ],
  home: [
    { label: "Color", placeholder: "e.g., Sage green" },
    { label: "Dimensions", placeholder: "e.g., Queen, 12 inch" },
  ],
  toys: [{ label: "Age", placeholder: "e.g., 5 and up" }],
  books: [
    { label: "Author", placeholder: "Who wrote it?" },
    { label: "Format", options: ["Hardcover", "Paperback", "E-book", "Audiobook"] },
  ],
  beauty: [
    { label: "Shade or scent", placeholder: "e.g., Vanilla" },
    { label: "Size", placeholder: "e.g., 3.4 oz" },
  ],
  sports: [
    { label: "Size", placeholder: "e.g., Large, 29 inch" },
    { label: "Color", placeholder: "e.g., Orange" },
  ],
};

export type ItemDetails = {
  category: string;
  values: Record<string, string>;
  notes: string;
};

export function fieldsFor(category: string, hasSize: boolean): DetailField[] {
  const fields = CATEGORY_FIELDS[category] ?? [];
  // A store page can list sizes for something that isn't clothing or shoes
  return hasSize && !fields.some((f) => f.label === "Size")
    ? [{ label: "Size" }, ...fields]
    : fields;
}

// Category details are kept at the front and back of an item's notes:
// "Size: M | Color: Navy | my own note | Category: clothing"
export function parseNotes(saved: string | null | undefined): ItemDetails {
  const parts = (saved ?? "").split(" | ");
  let category = "general";
  const last = parts.at(-1)?.match(/^Category: (\w+)$/)?.[1];
  if (last && ITEM_CATEGORIES.some((c) => c.value === last)) {
    category = last;
    parts.pop();
  }

  const values: Record<string, string> = {};
  const labels = fieldsFor(category, true).map((f) => f.label);
  while (parts.length > 0) {
    const [, label, value] = parts[0].match(/^([^:]+): ([\s\S]+)$/) ?? [];
    if (!label || !labels.includes(label) || label in values) break;
    values[label] = value;
    parts.shift();
  }
  // Older items have the width inside the size: "10 (Wide)"
  const width = category === "shoes" && values.Size?.match(/^(.*) \((Wide|Extra Wide)\)$/);
  if (width) {
    values.Size = width[1];
    values.Width ??= width[2];
  }
  return { category, values, notes: parts.join(" | ") };
}

export function buildNotes({ category, values, notes }: ItemDetails): string {
  const details = fieldsFor(category, !!values.Size)
    .map(({ label }) => [label, (values[label] ?? "").replace(/\s*\|\s*/g, "/").trim()])
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`);
  return [
    ...details,
    notes.trim(),
    category !== "general" && `Category: ${category}`,
  ]
    .filter(Boolean)
    .join(" | ");
}
