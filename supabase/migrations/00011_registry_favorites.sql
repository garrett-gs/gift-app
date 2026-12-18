-- Hearted registries, shown on the homepage. Safe to run more than once.
begin;

create table if not exists public.registry_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  registry_id uuid not null references public.registries(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, registry_id)
);

alter table public.registry_favorites enable row level security;
revoke all on public.registry_favorites from anon;
grant select, insert, delete on public.registry_favorites to authenticated;

drop policy if exists "Users manage their own favorites" on public.registry_favorites;
create policy "Users manage their own favorites"
  on public.registry_favorites for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

commit;
