-- People join an organisation through accept_organization_invitation() (or by creating it).
-- Managers no longer insert members directly.
drop policy if exists "Managers add membership" on public.organization_members;

-- Managers may change the role of members who are not the owner, and may not make anyone owner.
drop policy if exists "Managers update membership" on public.organization_members;
create policy "Managers update membership" on public.organization_members for update
using (public.can_manage_organization(organization_id) and role <> 'owner')
with check (public.can_manage_organization(organization_id) and role <> 'owner');

-- Only the role column can be changed from the app.
revoke update on table public.organization_members from anon, authenticated;
grant update (role) on table public.organization_members to authenticated;

-- Accepting an invitation never changes an existing owner's membership.
create or replace function public.accept_organization_invitation(invitation_token uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare invitation organization_invitations%rowtype; current_email text;
begin
  current_email := lower(coalesce(auth.jwt()->>'email',''));
  select * into invitation from organization_invitations
  where token=invitation_token and status='pending' and expires_at>now() for update;
  if not found then raise exception 'Invitation is invalid or expired'; end if;
  if lower(invitation.email)<>current_email then raise exception 'Sign in with the invited email address'; end if;
  insert into organization_members(organization_id,user_id,email,role)
  values(invitation.organization_id,auth.uid(),current_email,invitation.role)
  on conflict(organization_id,user_id) do update set role=excluded.role,email=excluded.email
  where organization_members.role <> 'owner';
  update organization_invitations set status='accepted',accepted_by=auth.uid() where id=invitation.id;
  return invitation.organization_id;
end $$;
