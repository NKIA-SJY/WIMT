-- Upload claims and send_decoration. security definer, search_path empty, no dynamic SQL.

-- Same normalization as handle_new_user (NFKC + btrim of the same whitespace set, no control chars,
-- 1-20 code points, not reserved). Returns the normalized name, or null when invalid.
-- (handle_new_user keeps its inline copy; the applied Task 2 migration is not edited.)
create function public.normalize_display_name(p_name text) returns text
language sql immutable security definer set search_path = ''
as $$
  select case when v is null or char_length(v) not between 1 and 20 or v ~ '[[:cntrl:]]'
              or public.is_reserved_name(v) then null else v end
  from (select btrim(normalize(p_name, nfkc), E' \t\n\r\u000b\f　​﻿') as v) s
$$;

-- Caller gate: logged in -> email verified -> not banned. Locks the caller's profile row, which
-- serializes that user's own counts (uploads/day, sends/24h). Returns the caller's email.
create function public.require_active_user() returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare v_email text; v_confirmed timestamptz; v_banned bool;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select u.email, u.email_confirmed_at into v_email, v_confirmed from auth.users u where u.id = auth.uid();
  if not found then raise exception 'not_authenticated'; end if;
  if v_confirmed is null then raise exception 'not_verified'; end if;
  select is_banned into v_banned from public.profiles where user_id = auth.uid() for update;
  if not found then raise exception 'not_authenticated'; end if;
  if v_banned then raise exception 'banned'; end if;
  return v_email;
end $$;

create function public.claim_upload(p_image_key text) returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  perform public.require_active_user();
  if p_image_key is null or p_image_key !~ '^u_[A-Za-z0-9_-]{22}$' then raise exception 'bad_input'; end if;
  if (select count(*) from public.uploads
      where user_id = auth.uid() and (created_at at time zone 'Asia/Seoul')::date = v_today) >= 20 then
    raise exception 'upload_limit';
  end if;
  -- ponytail: global count is not locked; may overshoot max_uploads_total by in-flight claims.
  if (select count(*) from public.uploads) >= (select max_uploads_total from public.app_config) then
    raise exception 'storage_full';
  end if;
  insert into public.uploads (image_key, user_id) values (p_image_key, auth.uid())
  on conflict (image_key) do nothing;
  if not found then raise exception 'bad_input'; end if;
end $$;

create function public.send_decoration(
  p_key text, p_kind text, p_image_key text, p_x real, p_y real, p_display_name text, p_body text
) returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_email text := public.require_active_user();
  v_tree public.trees;
  v_name text;
  v_deco uuid;
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'bad_input'; end if;
  -- Serializes all sends to this tree, so the 100 / per-sender caps cannot be raced past.
  select * into v_tree from public.trees where share_key = p_key for update;
  if not found then raise exception 'not_found'; end if;
  if v_tree.owner_id = auth.uid() then raise exception 'own_tree'; end if;
  if now() >= (select write_close_at from public.app_config) then raise exception 'closed'; end if;

  v_name := public.normalize_display_name(p_display_name);
  if v_name is null
     or p_body is null or char_length(p_body) not between 1 and 1000
     or p_x is null or p_y is null or p_x not between 0 and 1 or p_y not between 0 and 1
     or p_kind is null or p_kind not in ('preset','frame','drawn')
     or p_image_key is null then
    raise exception 'bad_input';
  end if;
  if p_kind = 'preset' then
    if p_image_key !~ '^preset-0[1-8]$' then raise exception 'bad_input'; end if;
  else
    -- Lock the upload row: a retry/double-tap with the same key waits, then sees used = true.
    perform 1 from public.uploads
      where image_key = p_image_key and user_id = auth.uid() and not used for update;
    if not found then raise exception 'bad_input'; end if;
  end if;

  if (select count(*) from public.decorations where tree_id = v_tree.id) >= 100 then raise exception 'tree_full'; end if;
  if (select count(*) from public.decorations where tree_id = v_tree.id and sender_id = auth.uid()) >= 2 then
    raise exception 'per_tree_limit';
  end if;
  if (select count(*) from public.decorations
      where sender_id = auth.uid() and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'daily_limit';
  end if;

  insert into public.decorations (tree_id, sender_id, kind, image_key, x, y)
  values (v_tree.id, auth.uid(), p_kind, p_image_key, p_x, p_y) returning id into v_deco;
  insert into public.letters (decoration_id, sender_id, sender_display_name, body)
  values (v_deco, auth.uid(), v_name, p_body);
  insert into public.sender_records (decoration_id, sender_id, sender_email)
  values (v_deco, auth.uid(), v_email);
  if p_kind <> 'preset' then update public.uploads set used = true where image_key = p_image_key; end if;
  return v_deco;
end $$;

revoke execute on function public.normalize_display_name(text), public.require_active_user(),
  public.claim_upload(text), public.send_decoration(text, text, text, real, real, text, text)
  from public, anon, authenticated;
grant execute on function public.claim_upload(text), public.send_decoration(text, text, text, real, real, text, text)
  to authenticated;
