-- Profile privacy. Safe to run more than once.
--   * Full profile rows (email, phone, dates) are readable only by their owner.
--   * Other people are read through get_people(): name and photo for anyone,
--     birthday/bio/likes/dislikes only when connected through a registry.
--   * Invitations can no longer be listed; get_invitation() needs the token.
begin;

create or replace function public.get_people(p_ids uuid[])
returns table (
  id uuid, display_name text, avatar_url text,
  bio text, interests text, dislikes text, birthday text
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.display_name, p.avatar_url,
    case when c.ok then p.bio end,
    case when c.ok then p.interests end,
    case when c.ok then p.dislikes end,
    case when c.ok then p.birthday::text end
  from public.profiles p
  cross join lateral (
    select p.id = auth.uid() or exists (
      select 1
      from public.subscriptions s
      join public.registries r on r.id = s.registry_id
      where (s.subscriber_id = auth.uid() and r.owner_id = p.id)
         or (s.subscriber_id = p.id and r.owner_id = auth.uid())
    ) as ok
  ) c
  where auth.uid() is not null and p.id = any(p_ids);
$$;

-- Find Friends: only echoes back an email or phone the caller already supplied.
create or replace function public.find_people(p_emails text[], p_phones text[])
returns table (
  id uuid, display_name text, avatar_url text,
  matched_email text, matched_phone text
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.display_name, p.avatar_url,
    case when p.email = any(p_emails) then p.email end,
    case when p.phone = any(p_phones) then p.phone end
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and (p.email = any(p_emails) or p.phone = any(p_phones));
$$;

create or replace function public.get_invitation(p_token text)
returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'registry_title', r.title,
    'owner_name', p.display_name,
    'expires_at', i.expires_at
  )
  from public.invitations i
  join public.registries r on r.id = i.registry_id
  join public.profiles p on p.id = r.owner_id
  where auth.uid() is not null and i.invite_token = p_token;
$$;

revoke all on function public.get_people(uuid[]) from public, anon;
revoke all on function public.find_people(text[], text[]) from public, anon;
revoke all on function public.get_invitation(text) from public, anon;
grant execute on function public.get_people(uuid[]) to authenticated;
grant execute on function public.find_people(text[], text[]) to authenticated;
grant execute on function public.get_invitation(text) to authenticated;

-- Remove every existing read rule on these tables, whatever it was named.
-- (The owners' "manage invitations" rule is FOR ALL, so it stays.)
do $$
declare pol record;
begin
  for pol in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'invitations')
      and (cmd = 'SELECT' or (cmd = 'ALL' and qual = 'true'))
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

alter table public.profiles enable row level security;
alter table public.invitations enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

commit;

-- Shows the rules now in place.
select tablename, policyname, cmd, qual
from pg_policies
where schemaname = 'public' and tablename in ('profiles', 'invitations')
order by 1, 2;
