-- Used by api/invitations.js to send one email per invitation per minute.
alter table public.organization_invitations add column if not exists last_sent_at timestamptz;
