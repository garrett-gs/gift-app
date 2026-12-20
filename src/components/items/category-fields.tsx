"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ITEM_CATEGORIES } from "@/lib/constants";
import { fieldsFor, type ItemDetails } from "@/lib/item-details";

// The category, and whatever is worth knowing about that kind of thing
export function CategoryFields({
  details,
  onChange,
  storeSizes = [],
}: {
  details: ItemDetails;
  onChange: (details: ItemDetails) => void;
  // Sizes listed on the store's page, when there are any
  storeSizes?: string[];
}) {
  const { category, values } = details;
  const fields = fieldsFor(category, storeSizes.length > 0 || !!values.Size);
  const setValue = (label: string, value: string) =>
    onChange({ ...details, values: { ...values, [label]: value } });

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="category">Category</Label>
        <Select
          items={ITEM_CATEGORIES}
          value={category}
          onValueChange={(val) => onChange({ ...details, category: val || "general" })}
        >
          <SelectTrigger id="category" className="w-full data-[size=default]:h-10">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            {ITEM_CATEGORIES.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>
                {cat.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {fields.map(({ label, options, placeholder }) => {
        const id = `detail-${label.toLowerCase().replace(/\W+/g, "-")}`;
        const choices = label === "Size" && storeSizes.length > 0 ? storeSizes : options;
        const value = values[label] ?? "";
        return (
          <div key={label} className="space-y-2">
            <Label htmlFor={id}>{label}</Label>
            {choices && (
              <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
                {choices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={value === choice}
                    onClick={() => setValue(label, value === choice ? "" : choice)}
                    className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                      value === choice
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    {choice}
                  </button>
                ))}
              </div>
            )}
            {(!choices || placeholder) && (
              <Input
                id={id}
                placeholder={placeholder}
                value={choices?.includes(value) ? "" : value}
                onChange={(e) => setValue(label, e.target.value)}
                maxLength={60}
                autoComplete="off"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
