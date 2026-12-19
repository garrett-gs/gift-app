-- Requests inside a registry: a general idea (with several pictures) or a
-- gift card, as well as specific items. Safe to run more than once.
begin;

alter table public.registry_items
  add column if not exists kind text not null default 'item',
  add column if not exists image_urls text[] not null default '{}';

alter table public.registry_items
  drop constraint if exists registry_items_kind_check;
alter table public.registry_items
  add constraint registry_items_kind_check
  check (kind in ('item', 'idea', 'gift_card'));

commit;

notify pgrst, 'reload schema';
