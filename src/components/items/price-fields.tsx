"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePrice, type Prices } from "@/lib/prices";

const FIELDS = [
  { key: "sale", id: "salePrice", label: "Sale price", placeholder: "If on sale", step: "0.01" },
  { key: "percent", id: "percentOff", label: "% off", placeholder: "e.g., 25", step: "any" },
  { key: "regular", id: "regularPrice", label: "Regular price", placeholder: "0.00", step: "0.01" },
] as const;

export function PriceFields({
  prices,
  onChange,
}: {
  prices: Prices;
  onChange: (prices: Prices) => void;
}) {
  const sale = Number(prices.sale);
  const regular = Number(prices.regular);
  let hint: string | null = null;
  if (prices.percent && !prices.regular) hint = "Enter the regular price to work out the sale price.";
  else if (prices.sale && prices.regular && sale >= regular) {
    hint = "The sale price should be lower than the regular price.";
  }

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-[1fr_4.5rem_1fr] gap-3">
        {FIELDS.map(({ key, id, label, placeholder, step }) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={id} className="whitespace-nowrap">
              {label}
            </Label>
            <Input
              id={id}
              type="number"
              inputMode="decimal"
              min="0"
              max={key === "percent" ? "100" : undefined}
              step={step}
              placeholder={placeholder}
              value={prices[key]}
              onChange={(e) => onChange(changePrice(prices, key, e.target.value))}
              autoComplete="off"
            />
          </div>
        ))}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
