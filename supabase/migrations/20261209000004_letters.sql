-- Letter reads. The only functions that return letter bodies. security definer, search_path empty.

-- Tree owner reads letters on their own tree, only after letters_open_at. Hidden decorations excluded.
create function public.get_my_letters()
returns table (decoration_id uuid, sender_display_name text, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if now() < (select letters_open_at from public.app_config) then raise exception 'not_open'; end if;
  return query
    select l.decoration_id, l.sender_display_name, l.body, l.created_at
    from public.letters l
    join public.decorations d on d.id = l.decoration_id
    join public.trees t on t.id = d.tree_id
    where t.owner_id = auth.uid() and not d.hidden
    order by l.created_at desc;
end $$;

-- Sender reads their own sent letters. No tree key, no email; recipient is the tree owner's display name.
create function public.get_sent_letters()
returns table (decoration_id uuid, image_key text, recipient_name text, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return query
    select l.decoration_id, d.image_key, p.display_name, l.body, l.created_at
    from public.letters l
    join public.decorations d on d.id = l.decoration_id
    join public.trees t on t.id = d.tree_id
    join public.profiles p on p.user_id = t.owner_id
    where l.sender_id = auth.uid()
    order by l.created_at desc;
end $$;

revoke execute on function public.get_my_letters(), public.get_sent_letters() from public, anon, authenticated;
grant execute on function public.get_my_letters(), public.get_sent_letters() to authenticated;
