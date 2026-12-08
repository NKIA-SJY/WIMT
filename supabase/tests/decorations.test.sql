begin;
select plan(47);

-- users: a1 owner, b1 sender, c1 unverified, d1 banned, e1 upload-limit, g1 daily-limit,
-- h1 full-tree owner, k1 second tree owner, m1 boundary sender, n1 other user
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000' || u.id)::uuid, u.email, case when u.id = 'c1' then null else now() end,
  jsonb_build_object('display_name', u.nm)
from (values ('a1','owner@x.example','주인'), ('b1','sender@x.example','손님'), ('c1','unverified@x.example','미인증'),
  ('d1','banned@x.example','정지'), ('e1','e@x.example','이'), ('a2','g@x.example','지'),
  ('b2','h@x.example','히'), ('c2','k@x.example','케'), ('d2','m@x.example','엠'), ('e2','n@x.example','엔')) u(id, email, nm);
update public.profiles set is_banned = true where user_id = '00000000-0000-0000-0000-0000000000d1';
update public.app_config set write_close_at = now() + interval '1 day', max_uploads_total = 1000;

insert into public.trees (owner_id, share_key, shape, color) values
  ('00000000-0000-0000-0000-0000000000a1', 'ownerTreeKey0000000000', 'classic', 'green'),
  ('00000000-0000-0000-0000-0000000000b2', 'fullTreeKey00000000000', 'classic', 'green'),
  ('00000000-0000-0000-0000-0000000000c2', 'otherTreeKey0000000000', 'classic', 'green');
-- full tree: 100 decorations from deleted senders
insert into public.decorations (tree_id, kind, image_key, x, y)
select id, 'preset', 'preset-01', 0.5, 0.5 from public.trees, generate_series(1, 100) where share_key = 'fullTreeKey00000000000';
-- g1: 30 sends in the last 24h across 15 other trees (2 each)
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select gen_random_uuid(), 'f' || i || '@x.example', now(), jsonb_build_object('display_name', 'f' || i) from generate_series(1, 15) i;
insert into public.trees (owner_id, shape, color)
select user_id, 'classic', 'red' from public.profiles where display_name ~ '^f[0-9]+$';
insert into public.decorations (tree_id, sender_id, kind, image_key, x, y)
select t.id, '00000000-0000-0000-0000-0000000000a2'::uuid, 'preset', 'preset-01', 0.5, 0.5
from public.trees t join public.profiles p on p.user_id = t.owner_id, generate_series(1, 2) where p.display_name ~ '^f[0-9]+$';
-- e1: 20 uploads today
insert into public.uploads (image_key, user_id)
select 'u_' || lpad(i::text, 22, 'e'), '00000000-0000-0000-0000-0000000000e1' from generate_series(1, 20) i;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
set local role authenticated;

-- claim_upload
select throws_ok($$select public.claim_upload('bad')$$, 'P0001', 'bad_input', 'claim: bad key format');
select throws_ok($$select public.claim_upload('u_AAAAAAAAAAAAAAAAAAAAA!')$$, 'P0001', 'bad_input', 'claim: bad chars');
select lives_ok($$select public.claim_upload('u_bbbbbbbbbbbbbbbbbbbbb1')$$, 'claim ok');
select throws_ok($$select public.claim_upload('u_bbbbbbbbbbbbbbbbbbbbb1')$$, 'P0001', 'bad_input', 'claim: same key twice');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok($$select public.claim_upload('u_cccccccccccccccccccccc')$$, 'P0001', 'not_verified', 'claim: not_verified');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select throws_ok($$select public.claim_upload('u_dddddddddddddddddddddd')$$, 'P0001', 'banned', 'claim: banned');
set local request.jwt.claims = '{}';
select throws_ok($$select public.claim_upload('u_AAAAAAAAAAAAAAAAAAAAAA')$$, 'P0001', 'not_authenticated', 'claim: not_authenticated');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select throws_ok($$select public.claim_upload('u_eeeeeeeeeeeeeeeeeeeeee')$$, 'P0001', 'upload_limit', 'claim: upload_limit');
reset role;
update public.app_config set max_uploads_total = (select count(*) from public.uploads);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select throws_ok($$select public.claim_upload('u_nnnnnnnnnnnnnnnnnnnnnn')$$, 'P0001', 'storage_full', 'claim: storage_full');
reset role;
update public.app_config set max_uploads_total = 1000;
set local role authenticated;

-- send_decoration errors
set local request.jwt.claims = '{}';
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'not_authenticated', 'send: not_authenticated');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'not_verified', 'send: not_verified');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'banned', 'send: banned');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select throws_ok($$select public.send_decoration('short','preset','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'bad_input', 'send: bad tree key format');
select throws_ok($$select public.send_decoration('nonexistentTreeKey0000','preset','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'not_found', 'send: tree not_found');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'own_tree', 'send: own_tree');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

-- bad_input variants (checked against owner tree; none may insert)
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'','hi')$$, 'P0001', 'bad_input', 'bad_input: empty name');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'   ','hi')$$, 'P0001', 'bad_input', 'bad_input: blank name');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,repeat('가',21),'hi')$$, 'P0001', 'bad_input', 'bad_input: name 21');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'ＡＤＭＩＮ','hi')$$, 'P0001', 'bad_input', 'bad_input: reserved name (fullwidth)');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,E'a\u0007b','hi')$$, 'P0001', 'bad_input', 'bad_input: control char in name');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'나','')$$, 'P0001', 'bad_input', 'bad_input: empty body');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',1.5,0.5,'나','hi')$$, 'P0001', 'bad_input', 'bad_input: x out of range');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,-0.1,'나','hi')$$, 'P0001', 'bad_input', 'bad_input: y out of range');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','sticker','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'bad_input', 'bad_input: kind');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-09',0.5,0.5,'나','hi')$$, 'P0001', 'bad_input', 'bad_input: preset key');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','frame','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'bad_input', 'bad_input: frame with preset key');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','frame','u_neverclaimed0000000000',0.5,0.5,'나','hi')$$, 'P0001', 'bad_input', 'bad_input: unclaimed upload');

-- other_users_upload_rejected (b1's upload used by n1)
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','frame','u_bbbbbbbbbbbbbbbbbbbbb1',0.5,0.5,'나','hi')$$, 'P0001', 'bad_input', 'other_users_upload_rejected');

-- happy paths (b1)
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select matches(public.send_decoration('ownerTreeKey0000000000','preset','preset-03',0.25,0.75,'  손님  ','첫 편지')::text,
  '^[0-9a-f-]{36}$', 'happy_path_preset');
select is(public.send_decoration('ownerTreeKey0000000000','drawn','u_bbbbbbbbbbbbbbbbbbbbb1',0.5,0.5,'손님','두번째') is not null, true, 'happy_path_upload');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','drawn','u_bbbbbbbbbbbbbbbbbbbbb1',0.5,0.5,'손님','again')$$, 'P0001', 'bad_input', 'image_key_reuse');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'손님','third')$$, 'P0001', 'per_tree_limit', 'per_tree_limit');
reset role;
select is((select count(*)::int from public.decorations d join public.trees t on t.id = d.tree_id where t.share_key = 'ownerTreeKey0000000000'), 2, 'exactly 2 decorations (no duplicates)');
select is((select used from public.uploads where image_key = 'u_bbbbbbbbbbbbbbbbbbbbb1'), true, 'upload marked used');
select is((select sender_email from public.sender_records sr join public.decorations d on d.id = sr.decoration_id where d.kind = 'preset' and d.sender_id = '00000000-0000-0000-0000-0000000000b1' and d.image_key = 'preset-03'),
  'sender@x.example', 'sender_record_has_email');
select is((select l.sender_display_name || '|' || l.body from public.letters l join public.decorations d on d.id = l.decoration_id where d.image_key = 'preset-03'),
  '손님|첫 편지', 'letter stored with trimmed name');

-- tree_full, daily_limit
set local role authenticated;
select throws_ok($$select public.send_decoration('fullTreeKey00000000000','preset','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'tree_full', 'tree_full');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'나','hi')$$, 'P0001', 'daily_limit', 'daily_limit');

-- closed / deadline_boundary (m1 on k1's tree)
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
reset role;
update public.app_config set write_close_at = now() + interval '1 second';
set local role authenticated;
select lives_ok($$select public.send_decoration('otherTreeKey0000000000','preset','preset-02',0.5,0.5,'엠','경계 전')$$, 'deadline_boundary: now()+1s passes');
reset role;
update public.app_config set write_close_at = now();
set local role authenticated;
select throws_ok($$select public.send_decoration('otherTreeKey0000000000','preset','preset-02',0.5,0.5,'엠','경계')$$, 'P0001', 'closed', 'deadline_boundary: now() is closed');
reset role;
update public.app_config set write_close_at = now() + interval '1 day';
set local role authenticated;

-- emoji_length and name normalization (b1 on k1's tree)
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select lives_ok($$select public.send_decoration('otherTreeKey0000000000','preset','preset-04',0.5,0.5,'손님',repeat('😀', 1000))$$, 'emoji_length: 1000 ok');
select throws_ok($$select public.send_decoration('otherTreeKey0000000000','preset','preset-04',0.5,0.5,'손님',repeat('😀', 1001))$$, 'P0001', 'bad_input', 'emoji_length: 1001 bad_input');
select lives_ok($$select public.send_decoration('otherTreeKey0000000000','preset','preset-05',0.5,0.5,'ＡＢ　',E'x')$$, 'name normalized send (limit-safe: 2nd on tree)') ;
reset role;
select is((select count(*)::int from public.letters where sender_display_name = 'AB'), 1, 'normalized name stored');
select is((select char_length(body) from public.letters where body like '😀%'), 1000, 'emoji body stored whole');

-- anon cannot execute
set local role anon;
select throws_ok($$select public.claim_upload('u_AAAAAAAAAAAAAAAAAAAAAA')$$, '42501', null, 'anon denied claim_upload');
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000','preset','preset-01',0.5,0.5,'나','hi')$$, '42501', null, 'anon denied send_decoration');
reset role;

select * from finish();
rollback;
