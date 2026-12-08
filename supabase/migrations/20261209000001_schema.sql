-- Tables: RLS on, no policies, no direct grants. Access only via security-definer functions.

create table public.app_config (
  id bool primary key default true check (id),
  letters_open_at timestamptz not null,
  write_close_at timestamptz not null,
  admin_email text,
  max_uploads_total int not null
);
insert into public.app_config (letters_open_at, write_close_at, admin_email, max_uploads_total)
values ('2026-12-25 00:00:00+09', '2026-12-25 00:00:00+09', null, 200000);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  is_banned bool not null default false,
  created_at timestamptz not null default now()
);

create function public.new_share_key() returns text
language sql volatile security definer set search_path = ''
as $$ select translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_') $$;

create table public.trees (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (user_id) on delete cascade,
  share_key text not null unique default public.new_share_key(),
  shape text not null check (shape in ('classic','round','slim')),
  color text not null check (color in ('red','green','ice','ink','gold')),
  created_at timestamptz not null default now()
);

create table public.uploads (
  image_key text primary key,
  user_id uuid references public.profiles (user_id) on delete set null,
  used bool not null default false,
  created_at timestamptz not null default now()
);

create table public.decorations (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees (id) on delete cascade,
  sender_id uuid references public.profiles (user_id) on delete set null,
  kind text not null check (kind in ('preset','frame','drawn')),
  image_key text not null,
  x real not null check (x between 0 and 1),
  y real not null check (y between 0 and 1),
  hidden bool not null default false,
  created_at timestamptz not null default now()
);

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  decoration_id uuid not null unique references public.decorations (id) on delete cascade,
  sender_id uuid references public.profiles (user_id) on delete set null,
  sender_display_name text not null check (char_length(sender_display_name) between 1 and 20),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  decoration_id uuid not null references public.decorations (id) on delete cascade,
  reporter_id uuid references public.profiles (user_id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 200),
  resolved bool not null default false,
  created_at timestamptz not null default now()
);

-- No FKs: kept regardless of account/decoration deletion.
create table public.sender_records (
  decoration_id uuid primary key,
  sender_id uuid,
  sender_email text not null,
  created_at timestamptz not null default now()
);

create table public.lookup_failures (
  ip text not null,
  created_at timestamptz not null default now()
);
create index on public.lookup_failures (ip, created_at);

alter table public.app_config enable row level security;
alter table public.profiles enable row level security;
alter table public.trees enable row level security;
alter table public.uploads enable row level security;
alter table public.decorations enable row level security;
alter table public.letters enable row level security;
alter table public.reports enable row level security;
alter table public.sender_records enable row level security;
alter table public.lookup_failures enable row level security;

revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Helpers
create function public.is_reserved_name(p_name text) returns boolean
language sql immutable security definer set search_path = ''
as $$ select lower(btrim(normalize(p_name, nfkc), E' 	
　​﻿')) in ('admin', 'administrator', '관리자', '운영자') $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select lower(btrim(u.email)) = lower(btrim(c.admin_email))
    from auth.users u cross join public.app_config c
    where u.id = auth.uid() and u.email_confirmed_at is not null and c.admin_email is not null
  ), false)
$$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_name text := btrim(normalize(new.raw_user_meta_data ->> 'display_name', nfkc), E' 	
　​﻿');
begin
  if v_name is null or char_length(v_name) not between 1 and 20 or v_name ~ '[[:cntrl:]]' or public.is_reserved_name(v_name) then
    raise exception 'bad_input';
  end if;
  insert into public.profiles (user_id, display_name) values (new.id, v_name);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

revoke execute on function public.is_reserved_name(text), public.is_admin(),
  public.new_share_key(), public.handle_new_user() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
