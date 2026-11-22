-- Regular (pre-sale) price, shown struck through next to a sale price.
-- Null when the item isn't on sale.
alter table public.registry_items
  add column if not exists regular_price numeric(10,2);
