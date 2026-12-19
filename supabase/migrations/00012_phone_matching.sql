-- Find Friends by phone number.
-- Phones were saved formatted ("(555) 123-4567") but matched as bare digits
-- ("5551234567"), so phone matches never hit. Normalize both sides, and save
-- the phone entered at sign-up onto the new profile.

create or replace function public.normalize_phone(p text)
returns text
language sql immutable
set search_path = ''
as $$
  select case
    when d is null or length(d) < 7 then null
    when length(d) = 11 and left(d, 1) = '1' then right(d, 10)
    else d
  end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) s;
$$;

update public.profiles
set phone = public.normalize_phone(phone)
where phone is not null and phone is distinct from public.normalize_phone(phone);

create or replace function public.find_people(p_emails text[], p_phones text[])
returns table (
  id uuid, display_name text, avatar_url text,
  matched_email text, matched_phone text
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.display_name, p.avatar_url,
    case when lower(p.email) = any(p_emails) then p.email end,
    case when public.normalize_phone(p.phone) = any(p_phones)
      then public.normalize_phone(p.phone) end
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and (lower(p.email) = any(p_emails)
         or public.normalize_phone(p.phone) = any(p_phones));
$$;

revoke all on function public.find_people(text[], text[]) from public, anon;
grant execute on function public.find_people(text[], text[]) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    public.normalize_phone(new.raw_user_meta_data ->> 'phone')
  );
  return new;
end;
$$;
