-- Find Friends: search people by name.
-- Returns only name, photo, the last 4 digits of their phone, the titles of
-- their public lists, and how they're connected to you. Never the full
-- phone number or email. Needs 3+ characters and returns at most 10 people.
create or replace function public.search_people(p_query text)
returns table (
  id uuid,
  display_name text,
  avatar_url text,
  phone_last4 text,
  list_titles text,
  connection text
)
language sql stable security definer set search_path = ''
as $$
  with q as (
    select
      '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
    where auth.uid() is not null and length(trim(coalesce(p_query, ''))) >= 3
  )
  select
    p.id,
    p.display_name,
    p.avatar_url,
    right(public.normalize_phone(p.phone), 4),
    (select string_agg(t.title, ', ')
       from (select r.title from public.registries r
             where r.owner_id = p.id and r.is_public
             order by r.created_at desc limit 3) t),
    case
      when exists (select 1 from public.subscriptions s
                   join public.registries r on r.id = s.registry_id
                   where s.subscriber_id = auth.uid() and r.owner_id = p.id)
        then 'you_follow'
      when exists (select 1 from public.subscriptions s
                   join public.registries r on r.id = s.registry_id
                   where s.subscriber_id = p.id and r.owner_id = auth.uid())
        then 'follows_you'
      when exists (select 1 from public.subscriptions a
                   join public.subscriptions b on b.registry_id = a.registry_id
                   where a.subscriber_id = auth.uid() and b.subscriber_id = p.id)
        then 'shared'
    end as connection
  from public.profiles p, q
  where p.id <> auth.uid()
    and p.display_name ilike q.pattern
  order by
    (case when exists (select 1 from public.subscriptions s
                       join public.registries r on r.id = s.registry_id
                       where (s.subscriber_id = auth.uid() and r.owner_id = p.id)
                          or (s.subscriber_id = p.id and r.owner_id = auth.uid()))
          then 0 else 1 end),
    p.display_name
  limit 10;
$$;

revoke all on function public.search_people(text) from public, anon;
grant execute on function public.search_people(text) to authenticated;
