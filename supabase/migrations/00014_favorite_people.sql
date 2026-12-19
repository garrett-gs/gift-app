-- Hearted people, shown as circles in What's New. Safe to run more than once.
begin;

create table if not exists public.favorite_people (
  user_id uuid not null references public.profiles(id) on delete cascade,
  person_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, person_id)
);

alter table public.favorite_people enable row level security;
revoke all on public.favorite_people from anon;
grant select, insert, delete on public.favorite_people to authenticated;

drop policy if exists "Users manage their own favorite people" on public.favorite_people;
create policy "Users manage their own favorite people"
  on public.favorite_people for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

commit;
