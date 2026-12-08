-- Reports, owner delete, admin moderation, account deletion. security definer, search_path empty.
-- Owner actions and delete_my_account need login only (R12: a ban only blocks sending).

create function public.report_decoration(p_decoration_id uuid, p_reason text) returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare v_owner uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select t.owner_id into v_owner from public.decorations d join public.trees t on t.id = d.tree_id
    where d.id = p_decoration_id;
  if not found then raise exception 'not_found'; end if;
  if v_owner <> auth.uid() then raise exception 'forbidden'; end if;
  if p_reason is null or char_length(p_reason) not between 1 and 200 then raise exception 'bad_input'; end if;
  insert into public.reports (decoration_id, reporter_id, reason) values (p_decoration_id, auth.uid(), p_reason);
  update public.decorations set hidden = true where id = p_decoration_id;
end $$;

-- Returns the R2 key to delete (null for preset or already admin-removed).
create function public.delete_decoration(p_decoration_id uuid) returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare v_owner uuid; v_key text; v_kind text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select t.owner_id, d.image_key, d.kind into v_owner, v_key, v_kind
    from public.decorations d join public.trees t on t.id = d.tree_id where d.id = p_decoration_id;
  if not found then raise exception 'not_found'; end if;
  if v_owner <> auth.uid() then raise exception 'forbidden'; end if;
  delete from public.decorations where id = p_decoration_id; -- letters/reports cascade; sender_records stay
  return case when v_kind = 'preset' or v_key = 'removed' then null else v_key end;
end $$;

create function public.admin_list_reports()
returns table (report_id uuid, decoration_id uuid, image_key text, reason text, reported_at timestamptz,
               sender_id uuid, sender_email text, resolved boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query
    select r.id, r.decoration_id, d.image_key, r.reason, r.created_at, s.sender_id, s.sender_email, r.resolved
    from public.reports r
    join public.decorations d on d.id = r.decoration_id
    left join public.sender_records s on s.decoration_id = r.decoration_id
    order by r.resolved, r.created_at desc;
end $$;

-- Keeps hidden, resolves reports, returns the key for the Worker to delete from R2 (null for preset/already removed).
create function public.admin_remove_decoration(p_decoration_id uuid) returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare v_key text; v_kind text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select image_key, kind into v_key, v_kind from public.decorations where id = p_decoration_id for update;
  if not found then raise exception 'not_found'; end if;
  update public.decorations set hidden = true, image_key = case when kind = 'preset' then image_key else 'removed' end
    where id = p_decoration_id;
  update public.reports set resolved = true where decoration_id = p_decoration_id;
  return case when v_kind = 'preset' or v_key = 'removed' then null else v_key end;
end $$;

create function public.admin_restore_decoration(p_decoration_id uuid) returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.decorations set hidden = false where id = p_decoration_id;
  if not found then raise exception 'not_found'; end if;
  update public.reports set resolved = true where decoration_id = p_decoration_id;
end $$;

create function public.admin_ban_user(p_user_id uuid) returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.profiles set is_banned = true where user_id = p_user_id;
  if not found then raise exception 'not_found'; end if;
end $$;

-- Returns upload keys on my tree (Worker deletes them from R2), then deletes the auth user.
-- FKs: profile -> tree -> decorations -> letters cascade; sent decorations/letters/uploads/reports
-- get sender_id/user_id/reporter_id null; sender_records have no FKs and remain.
create function public.delete_my_account() returns text[]
language plpgsql volatile security definer set search_path = ''
as $$
declare v_keys text[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select coalesce(array_agg(d.image_key), '{}') into v_keys
    from public.decorations d join public.trees t on t.id = d.tree_id
    where t.owner_id = auth.uid() and d.kind <> 'preset' and d.image_key <> 'removed';
  delete from auth.users where id = auth.uid();
  return v_keys;
end $$;

revoke execute on function public.report_decoration(uuid, text), public.delete_decoration(uuid),
  public.admin_list_reports(), public.admin_remove_decoration(uuid), public.admin_restore_decoration(uuid),
  public.admin_ban_user(uuid), public.delete_my_account() from public, anon, authenticated;
grant execute on function public.report_decoration(uuid, text), public.delete_decoration(uuid),
  public.admin_list_reports(), public.admin_remove_decoration(uuid), public.admin_restore_decoration(uuid),
  public.admin_ban_user(uuid), public.delete_my_account() to authenticated;
