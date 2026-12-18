-- Let one invite link be used by many people (e.g. sent to a family group
-- text). Previously the first person to accept "used up" the link.
-- accepted_at now just records the most recent acceptance.
create or replace function public.accept_invitation(p_token text)
returns json
language plpgsql
security definer set search_path = ''
as $$
declare
  v_invitation record;
begin
  select * into v_invitation
  from public.invitations
  where invite_token = p_token
    and expires_at > now();

  if not found then
    return json_build_object('success', false, 'error', 'Invalid or expired invitation');
  end if;

  if exists (
    select 1 from public.registries r
    where r.id = v_invitation.registry_id
      and r.owner_id = auth.uid()
  ) then
    return json_build_object('success', false, 'error', 'Cannot subscribe to your own registry');
  end if;

  insert into public.subscriptions (subscriber_id, registry_id, role)
  values (auth.uid(), v_invitation.registry_id, v_invitation.role)
  on conflict (subscriber_id, registry_id) do nothing;

  update public.invitations
  set accepted_at = now()
  where id = v_invitation.id;

  return json_build_object(
    'success', true,
    'registry_id', v_invitation.registry_id
  );
end;
$$;
