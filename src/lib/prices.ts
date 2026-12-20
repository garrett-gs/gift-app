// What's typed in the three price boxes of an item form
export type Prices = { sale: string; percent: string; regular: string };

export const NO_PRICES: Prices = { sale: "", percent: "", regular: "" };

// Items are stored as the price to pay, plus the regular price when on sale.
// A lone price is a regular price.
export function toPrices(price?: number | null, regularPrice?: number | null): Prices {
  if (price == null) return { ...NO_PRICES, regular: regularPrice ? String(regularPrice) : "" };
  if (regularPrice != null && regularPrice > price) {
    return { sale: String(price), percent: "", regular: String(regularPrice) };
  }
  return { ...NO_PRICES, regular: String(price) };
}

export function fromPrices({ sale, regular }: Prices) {
  return sale ? { price: sale, regularPrice: regular } : { price: regular, regularPrice: "" };
}

export function changePrice(prices: Prices, field: keyof Prices, value: string): Prices {
  const next = { ...prices, [field]: value };
  // A sale price typed by hand replaces the percentage
  if (field === "sale") return { ...next, percent: "" };
  if (!next.percent) return field === "percent" ? { ...next, sale: "" } : next;

  const percent = Number(next.percent);
  const regular = Number(next.regular);
  const valid = percent > 0 && percent <= 100 && regular > 0;
  return { ...next, sale: valid ? (Math.round(regular * (100 - percent)) / 100).toFixed(2) : "" };
}
