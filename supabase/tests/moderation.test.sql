begin;
select plan(28);

-- a1 owner, b1 sender, e1 other, aa admin, c1 account-deleter (owner with tree + sender elsewhere)
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000' || u.id)::uuid, u.email, now(), jsonb_build_object('display_name', u.nm)
from (values ('a1','owner@x.example','주인'), ('b1','sender@x.example','손님'),
  ('e1','other@x.example','남'), ('aa','admin@x.example','관리'), ('c1','del@x.example','탈퇴')) u(id, email, nm);
update public.app_config set admin_email = 'admin@x.example', letters_open_at = now() - interval '1 second',
  write_close_at = now() + interval '1 day';

insert into public.trees (id, owner_id, share_key, shape, color) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'ownerTreeKey0000000000', 'classic', 'green'),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000c1', 'delTreeKey00000000000', 'classic', 'green');
insert into public.decorations (id, tree_id, sender_id, kind, image_key, x, y) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'preset', 'preset-01', 0.5, 0.5),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'drawn', 'u_aaaaaaaaaaaaaaaaaaaaaa', 0.5, 0.5),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'frame', 'u_bbbbbbbbbbbbbbbbbbbbbb', 0.5, 0.5),
  -- on c1's tree, from b1
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000b1', 'drawn', 'u_cccccccccccccccccccccc', 0.5, 0.5),
  -- c1 sent this to a1's tree
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000c1', 'preset', 'preset-02', 0.5, 0.5),
  ('00000000-0000-0000-0000-0000000000d6', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'preset', 'preset-03', 0.5, 0.5);
insert into public.letters (decoration_id, sender_id, sender_display_name, body) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', '손님', '비밀 본문1'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000b1', '손님', '본문2'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000b1', '손님', '본문3'),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000b1', '손님', '받은 편지'),
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000c1', '탈퇴', '보낸 편지');
insert into public.sender_records (decoration_id, sender_id, sender_email) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', 'sender@x.example'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000b1', 'sender@x.example'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000b1', 'sender@x.example'),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000b1', 'sender@x.example'),
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000c1', 'del@x.example');

set local role authenticated;

-- report
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok($$select public.report_decoration('00000000-0000-0000-0000-0000000000d1', '부적절')$$, 'report ok');
reset role;
select ok((select hidden from public.decorations where id = '00000000-0000-0000-0000-0000000000d1'), 'report_hides: hidden');
select is((select count(*)::int from public.reports where decoration_id = '00000000-0000-0000-0000-0000000000d1' and not resolved), 1, 'report_hides: row inserted');
set local role authenticated;
select throws_ok($$select public.report_decoration('00000000-0000-0000-0000-0000000000d1', '')$$, 'P0001', 'bad_input', 'report: empty reason');
select throws_ok($$select public.report_decoration('00000000-0000-0000-0000-0000000000d1', repeat('가', 201))$$, 'P0001', 'bad_input', 'report: 201 chars');
select throws_ok($$select public.report_decoration('00000000-0000-0000-0000-0000000009ff', 'x')$$, 'P0001', 'not_found', 'report: not_found');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select throws_ok($$select public.report_decoration('00000000-0000-0000-0000-0000000000d2', 'x')$$, 'P0001', 'forbidden', 'non_owner_report_forbidden');
select throws_ok($$select public.delete_decoration('00000000-0000-0000-0000-0000000000d2')$$, 'P0001', 'forbidden', 'non_owner_delete_forbidden');

-- admin gating
select throws_ok($$select * from public.admin_list_reports()$$, 'P0001', 'forbidden', 'non_admin_forbidden: list');
select throws_ok($$select public.admin_remove_decoration('00000000-0000-0000-0000-0000000000d1')$$, 'P0001', 'forbidden', 'non_admin_forbidden: remove');
select throws_ok($$select public.admin_restore_decoration('00000000-0000-0000-0000-0000000000d1')$$, 'P0001', 'forbidden', 'non_admin_forbidden: restore');
select throws_ok($$select public.admin_ban_user('00000000-0000-0000-0000-0000000000b1')$$, 'P0001', 'forbidden', 'non_admin_forbidden: ban');

-- delete: owner, upload key returned, letter cascades, sender_record kept
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select public.delete_decoration('00000000-0000-0000-0000-0000000000d2')), 'u_aaaaaaaaaaaaaaaaaaaaaa', 'delete returns upload key');
select is((select public.delete_decoration('00000000-0000-0000-0000-0000000000d6')), null, 'delete preset returns null');
reset role;
select is((select count(*)::int from public.letters where decoration_id = '00000000-0000-0000-0000-0000000000d2'), 0, 'delete_keeps_sender_record: letter gone');
select is((select count(*)::int from public.sender_records where decoration_id = '00000000-0000-0000-0000-0000000000d2'), 1, 'delete_keeps_sender_record: record kept');

-- admin list: email, no body
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}';
select is((select sender_email from public.admin_list_reports() where decoration_id = '00000000-0000-0000-0000-0000000000d1'), 'sender@x.example', 'admin_list_has_email_no_body: email');
select ok(pg_get_function_result('public.admin_list_reports()'::regprocedure) !~ 'body', 'admin_list_has_email_no_body: no body column');

-- admin remove / restore
select is((select public.admin_remove_decoration('00000000-0000-0000-0000-0000000000d3')), 'u_bbbbbbbbbbbbbbbbbbbbbb', 'admin remove returns key');
reset role;
select is((select image_key || hidden::text from public.decorations where id = '00000000-0000-0000-0000-0000000000d3'), 'removedtrue', 'admin remove: key removed, hidden');
set local role authenticated;
select lives_ok($$select public.admin_restore_decoration('00000000-0000-0000-0000-0000000000d1')$$, 'admin restore ok');
reset role;
select is((select hidden::text || (select resolved::text from public.reports limit 1) from public.decorations where id = '00000000-0000-0000-0000-0000000000d1'), 'falsetrue', 'admin restore: unhidden, resolved');

-- ban blocks send
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}';
select lives_ok($$select public.admin_ban_user('00000000-0000-0000-0000-0000000000e1')$$, 'admin ban ok');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select throws_ok($$select public.send_decoration('ownerTreeKey0000000000', 'preset', 'preset-01', 0.5, 0.5, '남', '안녕')$$, 'P0001', 'banned', 'ban_blocks_send');

-- account delete
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select public.delete_my_account()), array['u_cccccccccccccccccccccc'], 'delete_my_account returns tree upload keys');
reset role;
select is((select count(*)::int from public.trees where id = '00000000-0000-0000-0000-0000000000f3')
  + (select count(*)::int from public.decorations where id = '00000000-0000-0000-0000-0000000000d4')
  + (select count(*)::int from public.letters where decoration_id = '00000000-0000-0000-0000-0000000000d4'), 0, 'account_delete_cascades: tree + received gone');
select is((select count(*)::int from public.letters l join public.decorations d on d.id = l.decoration_id
  where l.decoration_id = '00000000-0000-0000-0000-0000000000d5' and l.sender_id is null and d.sender_id is null), 1, 'account_delete_cascades: sent kept, sender null');
select is((select count(*)::int from public.sender_records where decoration_id = '00000000-0000-0000-0000-0000000000d5'), 1, 'account_delete_cascades: sender_records kept');

select * from finish();
rollback;
