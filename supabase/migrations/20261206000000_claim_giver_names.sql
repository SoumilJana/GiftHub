-- Other givers in a Circle now see who plans to get or bought a wish (the gift tag shows
-- their initial), so two people don't quietly plan the same thing. The owner still never
-- sees claims on their own wishes: that filter is unchanged.
drop function public.circle_claims(uuid);
create function public.circle_claims(p_circle_id uuid)
returns table (item_id uuid, status public.claim_status, mine boolean, give_on date, giver_name text)
language sql stable security definer
set search_path = ''
as $$
  select c.item_id, c.status, c.claimed_by = (select auth.uid()),
         case when c.claimed_by = (select auth.uid()) then c.give_on end,
         p.display_name
  from public.claims c
  join public.items i on i.id = c.item_id
  join public.item_circles ic on ic.item_id = c.item_id and ic.circle_id = p_circle_id
  left join public.profiles p on p.id = c.claimed_by
  where private.is_circle_member(p_circle_id)
    and i.owner_id <> (select auth.uid())
    and i.status = 'active';
$$;
revoke execute on function public.circle_claims(uuid) from public, anon;
grant execute on function public.circle_claims(uuid) to authenticated;
