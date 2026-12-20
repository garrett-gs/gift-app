export const OCCASION_TYPES = [
  { value: "wishlist", label: "Wish List" },
  { value: "birthday", label: "Birthday" },
  { value: "christmas", label: "Christmas" },
  { value: "wedding", label: "Wedding" },
  { value: "baby_shower", label: "Baby Shower" },
  { value: "anniversary", label: "Anniversary" },
  { value: "housewarming", label: "Housewarming" },
  { value: "graduation", label: "Graduation" },
  { value: "valentines", label: "Valentine's Day" },
  { value: "mothers_day", label: "Mother's Day" },
  { value: "fathers_day", label: "Father's Day" },
] as const;

export const PRIORITY_LABELS: Record<number, string> = {
  1: "Nice to Have",
  2: "Would Like",
  3: "Want",
  4: "Really Want",
  5: "Must Have",
};

// Cool to hot, the more it's wanted
export const PRIORITY_COLORS: Record<number, string> = {
  1: "bg-stone-400",
  2: "bg-amber-300",
  3: "bg-amber-400",
  4: "bg-orange-500",
  5: "bg-red-600",
};

export const ITEM_CATEGORIES = [
  { value: "general", label: "General" },
  { value: "clothing", label: "Clothing" },
  { value: "shoes", label: "Shoes" },
  { value: "electronics", label: "Electronics" },
  { value: "home", label: "Home & Kitchen" },
  { value: "toys", label: "Toys & Games" },
  { value: "books", label: "Books" },
  { value: "beauty", label: "Beauty" },
  { value: "sports", label: "Sports & Outdoors" },
  { value: "other", label: "Other" },
] as const;

export const CLOTHING_SIZES = [
  "XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL",
] as const;

export const SHOE_SIZES = [
  "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5",
  "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14", "15", "16", "17",
] as const;

export const APP_NAME = "GIFT";
export const APP_DESCRIPTION = "Your universal gift registry";
