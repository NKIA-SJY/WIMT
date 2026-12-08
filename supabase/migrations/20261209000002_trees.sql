-- Tree RPCs. All security definer, search_path empty, no dynamic SQL.

create function public.create_tree(p_shape text, p_color text) returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare v_key text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_shape is null or p_shape not in ('classic','round','slim')
     or p_color is null or p_color not in ('red','green','ice','ink','gold') then
    raise exception 'bad_input';
  end if;
  insert into public.trees (owner_id, shape, color) values (auth.uid(), p_shape, p_color)
  on conflict (owner_id) do nothing
  returning share_key into v_key;
  if v_key is null then raise exception 'already_exists'; end if;
  return v_key;
end $$;

create function public.update_tree(p_shape text, p_color text) returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare v_tree public.trees;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_shape is null or p_shape not in ('classic','round','slim')
     or p_color is null or p_color not in ('red','green','ice','ink','gold') then
    raise exception 'bad_input';
  end if;
  select * into v_tree from public.trees where owner_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if p_shape <> v_tree.shape and exists (select 1 from public.decorations where tree_id = v_tree.id) then
    raise exception 'shape_locked';
  end if;
  update public.trees set shape = p_shape, color = p_color where id = v_tree.id;
end $$;

create function public.get_my_tree() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_tree public.trees; v_cfg public.app_config;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into v_tree from public.trees where owner_id = auth.uid();
  if not found then return null; end if;
  select * into v_cfg from public.app_config;
  return jsonb_build_object(
    'share_key', v_tree.share_key,
    'shape', v_tree.shape,
    'color', v_tree.color,
    'owner_name', (select display_name from public.profiles where user_id = v_tree.owner_id),
    'count', (select count(*) from public.decorations where tree_id = v_tree.id and not hidden),
    'shape_locked', exists (select 1 from public.decorations where tree_id = v_tree.id),
    'letters_open_at', v_cfg.letters_open_at,
    'write_close_at', v_cfg.write_close_at,
    'server_now', now(),
    'decorations', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'image_key', d.image_key, 'kind', d.kind, 'x', d.x, 'y', d.y,
                         'sender_name', (select l.sender_display_name from public.letters l where l.decoration_id = d.id))
                       order by d.created_at, d.id)
      from public.decorations d where d.tree_id = v_tree.id and not d.hidden), '[]'::jsonb));
end $$;

-- Failed lookups (bad_input / not_found) are RETURNED as {"error": "..."} rather than raised:
-- a raised exception would roll back the lookup_failures insert, defeating rate limiting.
-- rate_limited is raised (nothing to record).
create function public.get_tree_by_key(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_ip text := coalesce(nullif(btrim(split_part(
    coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)), ''), 'unknown');
  v_tree public.trees;
  v_closed bool;
begin
  delete from public.lookup_failures where created_at < now() - interval '1 hour';
  if (select count(*) from public.lookup_failures
      where ip = v_ip and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'rate_limited';
  end if;

  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{22}$' then
    insert into public.lookup_failures (ip) values (v_ip);
    return jsonb_build_object('error', 'bad_input');
  end if;
  select * into v_tree from public.trees where share_key = p_key;
  if not found then
    insert into public.lookup_failures (ip) values (v_ip);
    return jsonb_build_object('error', 'not_found');
  end if;

  select now() >= write_close_at into v_closed from public.app_config;
  return jsonb_build_object(
    'shape', v_tree.shape,
    'color', v_tree.color,
    'owner_name', (select display_name from public.profiles where user_id = v_tree.owner_id),
    'count', (select count(*) from public.decorations where tree_id = v_tree.id and not hidden),
    'is_mine', coalesce(auth.uid() = v_tree.owner_id, false),
    'my_sent_count', case when auth.uid() is null then 0 else
      (select count(*) from public.decorations where tree_id = v_tree.id and not hidden and sender_id = auth.uid()) end,
    'closed', v_closed,
    'server_now', now(),
    'decorations', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'image_key', d.image_key, 'x', d.x, 'y', d.y)
                       order by d.created_at, d.id)
      from public.decorations d where d.tree_id = v_tree.id and not d.hidden), '[]'::jsonb));
end $$;

revoke execute on function public.create_tree(text, text), public.update_tree(text, text),
  public.get_my_tree(), public.get_tree_by_key(text) from public, anon, authenticated;
grant execute on function public.create_tree(text, text), public.update_tree(text, text),
  public.get_my_tree(), public.get_tree_by_key(text) to authenticated;
grant execute on function public.get_tree_by_key(text) to anon;
