-- Owner-only numbers for /admin: who has joined, who is active, how full the free plan is.
-- Counts and account details only: never wish titles, notes, or who claimed what.

create table if not exists private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- The owner's two accounts.
insert into private.admins (user_id) values
  ('2639dcf0-f3bd-4d48-8620-6aa0ba670ee3'),
  ('ca175ee9-d37f-4495-9443-b66f01760ce8')
on conflict do nothing;

create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from private.admins where user_id = auth.uid()) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'generated_at', now(),
    'db_bytes', pg_database_size(current_database()),
    'totals', jsonb_build_object(
      'users', (select count(*) from auth.users),
      'active_7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
      'active_30d', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
      'new_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
      'unconfirmed', (select count(*) from auth.users where email_confirmed_at is null),
      'circles', (select count(*) from public.circles),
      'memberships', (select count(*) from public.circle_members),
      'items', (select count(*) from public.items),
      'items_7d', (select count(*) from public.items where created_at > now() - interval '7 days'),
      'reserved', (select count(*) from public.claims where status = 'reserved'),
      'bought', (select count(*) from public.claims where status = 'bought'),
      'given', (select count(*) from public.claims where given_at is not null),
      'bug_reports', (select count(*) from public.bug_reports),
      'bug_reports_7d', (select count(*) from public.bug_reports where created_at > now() - interval '7 days')
    ),
    'signups', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'users', d.n, 'items', d.items) order by d.day)
      from (
        select g.day::date as day,
          (select count(*) from auth.users u where u.created_at::date = g.day::date) as n,
          (select count(*) from public.items i where i.created_at::date = g.day::date) as items
        from generate_series(current_date - 29, current_date, interval '1 day') as g(day)
      ) d
    ), '[]'::jsonb),
    'stores', coalesce((
      select jsonb_agg(jsonb_build_object('domain', s.domain, 'items', s.n) order by s.n desc)
      from (
        select coalesce(nullif(domain, ''), '(no link)') as domain, count(*) as n
        from public.items group by 1 order by 2 desc limit 10
      ) s
    ), '[]'::jsonb),
    'users', coalesce((
      select jsonb_agg(row_to_json(x) order by x.joined desc)
      from (
        select
          u.id,
          p.display_name as name,
          u.email,
          u.created_at as joined,
          u.last_sign_in_at as last_seen,
          u.email_confirmed_at is not null as confirmed,
          coalesce(u.raw_app_meta_data ->> 'provider', 'email') as provider,
          (select count(*) from public.items i where i.owner_id = u.id) as items,
          (select count(*) from public.circle_members m where m.user_id = u.id) as circles
        from auth.users u
        left join public.profiles p on p.id = u.id
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- So the app can show the Admin link only to admins (answers for the caller only).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.admins where user_id = auth.uid());
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
