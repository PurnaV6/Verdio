-- Lets a user be deleted without leaving the database blocked.
-- Four columns pointed at auth.users with no delete rule, so deleting an account that had invited
-- someone, owned a shared project or appeared in the audit log failed. Those columns now go to null
-- instead (the audit log keeps actor_email, so the record of what happened stays readable).
-- Safe to run more than once.

do $$
declare
  target record;
  old_name text;
begin
  for target in
    select * from (values
      ('organization_invitations', 'invited_by'),
      ('organization_invitations', 'accepted_by'),
      ('organization_projects', 'owner_user_id'),
      ('organization_audit_events', 'actor_user_id')
    ) as t(table_name, column_name)
  loop
    select c.conname into old_name
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f'
      and c.conrelid = format('public.%I', target.table_name)::regclass
      and c.confrelid = 'auth.users'::regclass
      and a.attname = target.column_name
    limit 1;

    execute format('alter table public.%I alter column %I drop not null', target.table_name, target.column_name);

    if old_name is not null then
      execute format('alter table public.%I drop constraint %I', target.table_name, old_name);
    end if;

    execute format(
      'alter table public.%I add constraint %I foreign key (%I) references auth.users(id) on delete set null',
      target.table_name, target.table_name || '_' || target.column_name || '_fkey', target.column_name
    );
  end loop;
end $$;
