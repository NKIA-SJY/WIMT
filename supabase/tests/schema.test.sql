begin;
select plan(24);

-- rls_on_all
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
      and c.relname in ('app_config','profiles','trees','uploads','decorations','letters','reports','sender_records','lookup_failures')),
  9, 'rls_on_all: all 9 tables have RLS on');
select is(
  (select count(*)::int from pg_policies where schemaname = 'public'), 0, 'no policies in public');

-- anon_cannot_select (R2: privileges revoked -> permission denied)
set local role anon;
select throws_ok('select count(*) from public.letters', '42501', null, 'anon cannot select letters');
reset role;
set local role authenticated;
select throws_ok('select count(*) from public.letters', '42501', null, 'authenticated cannot select letters');
reset role;

-- profile_created_on_signup
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000a1', 'a@x.com', '{"display_name":"눈사람"}');
select is((select display_name from public.profiles where user_id = '00000000-0000-0000-0000-0000000000a1'),
  '눈사람', 'profile_created_on_signup');

-- reserved_name_rejected
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r1@x.com', '{"display_name":" Admin "}')$$,
  'P0001', 'bad_input', 'reserved: " Admin "');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r2@x.com', '{"display_name":"관리자"}')$$,
  'P0001', 'bad_input', 'reserved: 관리자');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r3@x.com', '{"display_name":""}')$$,
  'P0001', 'bad_input', 'empty name rejected');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r4@x.com', '{"display_name":"123456789012345678901"}')$$,
  'P0001', 'bad_input', '21-char name rejected');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r6@x.com', '{"display_name":"admin\u0009"}')$$,
  'P0001', 'bad_input', 'reserved: admin + tab');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r7@x.com', '{"display_name":"　관리자"}')$$,
  'P0001', 'bad_input', 'reserved: ideographic space + 관리자');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r8@x.com', '{"display_name":"ａｄｍｉｎ"}')$$,
  'P0001', 'bad_input', 'reserved: full-width admin');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r9@x.com', '{"display_name":"\u000a"}')$$,
  'P0001', 'bad_input', 'newline-only name rejected');
select lives_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r5@x.com', '{"display_name":"12345678901234567890"}')$$,
  '20-char name ok');
select ok(public.is_reserved_name('운영자') and public.is_reserved_name(' ADMINISTRATOR ') and not public.is_reserved_name('눈사람'), 'is_reserved_name');

-- share_key_format
select is((select count(*)::int from generate_series(1,100) where public.new_share_key() ~ '^[A-Za-z0-9_-]{22}$'),
  100, 'share_key_format x100');
select is((select count(distinct public.new_share_key())::int from generate_series(1,100)), 100, 'share_key unique x100');

-- is_admin
update auth.users set email = 'A@x.com', email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000000a1';
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000c1', 'c@x.com', now(), '{"display_name":"다른사람"}');
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000d1', 'd@x.com', '{"display_name":"미인증"}');

update public.app_config set admin_email = ' a@x.com';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
set local role authenticated;
select is(public.is_admin(), true, 'is_admin true for admin (case/trim-insensitive)');
reset role;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
set local role authenticated;
select is(public.is_admin(), false, 'is_admin false for other user');
reset role;
update public.app_config set admin_email = 'd@x.com';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select is(public.is_admin(), false, 'is_admin false when email unconfirmed');
update public.app_config set admin_email = null;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is(public.is_admin(), false, 'is_admin false when admin_email null');
set local request.jwt.claims = '{}';
select is(public.is_admin(), false, 'is_admin false when no caller');

-- anon cannot execute is_admin
set local role anon;
select throws_ok('select public.is_admin()', '42501', null, 'anon cannot execute is_admin');
reset role;

-- seed
select is((select max_uploads_total from public.app_config), 200000, 'seed max_uploads_total');

select * from finish();
rollback;
