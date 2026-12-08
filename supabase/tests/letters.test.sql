begin;
select plan(17);

-- a1 owner, b1 sender, e1 other, aa admin (own tree)
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000' || u.id)::uuid, u.email, now(), jsonb_build_object('display_name', u.nm)
from (values ('a1','owner@x.example','주인'), ('b1','sender@x.example','손님'),
  ('e1','other@x.example','남'), ('aa','admin@x.example','관리')) u(id, email, nm);
update public.app_config set letters_open_at = now() + interval '1 day', admin_email = 'admin@x.example';

insert into public.trees (id, owner_id, share_key, shape, color) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'ownerTreeKey0000000000', 'classic', 'green'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000aa', 'adminTreeKey0000000000', 'classic', 'green');
insert into public.decorations (id, tree_id, sender_id, kind, image_key, x, y, hidden, created_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'preset', 'preset-01', 0.5, 0.5, false, now() - interval '2 hours'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'preset', 'preset-02', 0.5, 0.5, true,  now() - interval '1 hour'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000b1', 'preset', 'preset-03', 0.5, 0.5, false, now());
insert into public.letters (decoration_id, sender_id, sender_display_name, body, created_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', '손님', '보이는 편지', now() - interval '2 hours'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000b1', '손님', '숨김 편지', now() - interval '1 hour'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000b1', '손님', '관리자 트리 편지', now());

set local role authenticated;

-- owner before open
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select throws_ok($$select * from public.get_my_letters()$$, 'P0001', 'not_open', 'owner_before_open_not_open');

-- owner after open: visible only, hidden excluded
reset role;
update public.app_config set letters_open_at = now() - interval '1 second';
set local role authenticated;
select is((select count(*)::int from public.get_my_letters()), 1, 'owner_after_open_reads: hidden excluded');
select is((select body from public.get_my_letters()), '보이는 편지', 'owner_after_open_reads: body');
select is((select sender_display_name from public.get_my_letters()), '손님', 'owner_after_open_reads: sender name');

-- visitors / sender see nothing of others' trees
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is((select count(*)::int from public.get_my_letters()), 0, 'visitor_cannot_read');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.get_my_letters()), 0, 'sender_has_no_tree_letters');

-- admin: only own tree's letters
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}';
select is((select string_agg(body, ',') from public.get_my_letters()), '관리자 트리 편지', 'admin_cannot_read_bodies: only own tree');

-- sent letters
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.get_sent_letters()), 3, 'sender_sees_own_sent');
select is((select body from public.get_sent_letters() limit 1), '관리자 트리 편지', 'sent: newest first');
select ok(not exists (select 1 from public.get_sent_letters() where recipient_name is null), 'sent: recipient_name present');
select is((select recipient_name from public.get_sent_letters() where image_key = 'preset-01'), '주인', 'sent: recipient_name is owner display_name');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is((select count(*)::int from public.get_sent_letters()), 0, 'sender_cannot_see_others_sent');

-- banned users can still read
reset role;
update public.profiles set is_banned = true where user_id in
  ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.get_my_letters()), 1, 'banned_owner_can_read');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.get_sent_letters()), 3, 'banned_sender_can_read_sent');

-- auth gates
set local request.jwt.claims = '{}';
select throws_ok($$select * from public.get_my_letters()$$, 'P0001', 'not_authenticated', 'my: not_authenticated');
select throws_ok($$select * from public.get_sent_letters()$$, 'P0001', 'not_authenticated', 'sent: not_authenticated');
reset role;
set local role anon;
select throws_ok($$select * from public.get_my_letters()$$, '42501', null, 'anon denied get_my_letters');
reset role;

select * from finish();
rollback;
