-- LOCAL ONLY. Never run against a hosted project. Not loaded by `supabase db reset` (config seed path is ./seed.sql).
--
--   docker exec -i supabase_db_WIMT psql -U postgres -v n=100 -v owner_email=seed-owner@example.com < supabase/seed-many.sql
--
-- n            number of decorations to put on the owner's tree (default 100)
-- owner_email  tree owner (default seed-owner@example.com). Created with password 'seedpass123' and a classic/red tree if missing.
-- Re-runnable: previous seed rows (senders seed-sender-*@seed.local and their decorations/letters) are deleted first.
-- Runs as postgres, so RPC limits (2 per sender per tree, daily limits) are bypassed; the data shape still respects them:
-- ceil(n/2) fake senders, each with exactly <=2 decorations on this tree.
\if :{?n} \else \set n 100 \endif
\if :{?owner_email} \else \set owner_email seed-owner@example.com \endif
\set ON_ERROR_STOP on

begin;
select setseed(0.42);

-- 1. previous seed rows
delete from public.decorations where sender_id in (select id from auth.users where email like 'seed-sender-%@seed.local');
delete from public.sender_records where sender_email like 'seed-sender-%@seed.local';
delete from auth.users where email like 'seed-sender-%@seed.local';

-- 2. owner + tree (psql variables are not expanded inside $$, so pass via a setting)
select set_config('seed.owner', :'owner_email', true);
do $$
declare
  v_email text := current_setting('seed.owner');
  v_id uuid;
begin
  select id into v_id from auth.users where email = v_email;
  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
      extensions.crypt('seedpass123', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{"display_name":"시드주인"}', now(), now(), '', '', '', '', '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text, 'email',
      jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), now(), now(), now());
  end if;
  insert into public.trees (owner_id, shape, color) values (v_id, 'classic', 'red') on conflict (owner_id) do nothing;
end $$;

-- 3. senders (2 decorations each)
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
  'seed-sender-' || i || '@seed.local', now(), '{"provider":"email","providers":["email"]}',
  jsonb_build_object('display_name', '친구' || i), now(), now(), '', '', '', '', '', '', '', ''
from generate_series(1, (:n + 1) / 2) i;

-- 4. decorations at random spots inside a triangle (y 0.15..0.88, half-width grows with y) + letters
with t as (select id from public.trees where owner_id = (select id from auth.users where email = :'owner_email')),
s as (select id, row_number() over (order by email) as rn from auth.users where email like 'seed-sender-%@seed.local'),
pts as (
  select g,
         0.15 + 0.73 * sqrt(random()) as y,
         random() as rx
  from generate_series(1, :n) g
),
d as (
  insert into public.decorations (tree_id, sender_id, kind, image_key, x, y)
  select t.id, s.id, 'preset', 'preset-0' || (1 + (g % 8)),
         (0.5 + (rx * 2 - 1) * 0.40 * (y - 0.1) / 0.8)::real, y::real
  from pts, t, s where s.rn = (g + 1) / 2
  returning id, sender_id
)
insert into public.letters (decoration_id, sender_id, sender_display_name, body)
select d.id, d.sender_id, p.display_name, '시드 편지입니다. 메리 크리스마스!'
from d join public.profiles p on p.user_id = d.sender_id;

commit;
select count(*) as decorations from public.decorations where tree_id = (select id from public.trees where owner_id = (select id from auth.users where email = :'owner_email'));
