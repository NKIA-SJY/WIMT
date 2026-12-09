begin;
select plan(21);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@secret.example', '{"display_name":"주인"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'guest@secret.example', '{"display_name":"손님"}');

set local request.headers = '{"x-forwarded-for":"9.9.9.9, 10.0.0.1"}';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
set local role authenticated;

-- create_returns_key
select matches(public.create_tree('classic', 'green'), '^[A-Za-z0-9_-]{22}$', 'create_returns_key');
select throws_ok($$select public.create_tree('round', 'red')$$, 'P0001', 'already_exists', 'create_twice_already_exists');
select throws_ok($$select public.create_tree('bogus', 'red')$$, 'P0001', null, 'bad shape rejected');
select is(public.get_my_tree() -> 'decorations', '[]'::jsonb, 'new tree has no decorations');
reset role;

-- seed decorations (3 visible incl. one by guest, 1 hidden) + letter with body
insert into public.decorations (id, tree_id, sender_id, kind, image_key, x, y, hidden, created_at)
select gen_random_uuid(), t.id, s.sid, 'preset', 'img' || s.n, 0.5, 0.5, s.hid, now() + (s.n || ' seconds')::interval
from public.trees t,
  (values (1, '00000000-0000-0000-0000-0000000000b1'::uuid, false),
          (2, '00000000-0000-0000-0000-0000000000b1'::uuid, false),
          (3, '00000000-0000-0000-0000-0000000000a1'::uuid, false),
          (4, '00000000-0000-0000-0000-0000000000b1'::uuid, true)) as s(n, sid, hid)
where t.owner_id = '00000000-0000-0000-0000-0000000000a1';
insert into public.letters (decoration_id, sender_id, sender_display_name, body)
select id, sender_id, '손님', 'SECRET_BODY_TEXT' from public.decorations where image_key = 'img1';

set local role authenticated;
-- color_change_ok_after_decoration / shape_change_locked_after_decoration
select lives_ok($$select public.update_tree('classic', 'gold')$$, 'color_change_ok_after_decoration');
select throws_ok($$select public.update_tree('slim', 'gold')$$, 'P0001', 'shape_locked', 'shape_change_locked_after_decoration');
select is(public.get_my_tree() ->> 'color', 'gold', 'color updated');

-- get_my_tree shape + hidden_excluded + order
select is((public.get_my_tree() ->> 'count')::int, 3, 'hidden_excluded: count');
select is((select jsonb_agg(d ->> 'image_key') from jsonb_array_elements(public.get_my_tree() -> 'decorations') d),
  '["img1","img2","img3"]'::jsonb, 'hidden_excluded: list in created_at order');
select is((public.get_my_tree() ->> 'shape_locked')::bool, true, 'shape_locked flag');
-- owner sees who hung each ornament (name only, never the letter body)
select is((select jsonb_agg(d -> 'sender_name') from jsonb_array_elements(public.get_my_tree() -> 'decorations') d),
  '["손님", null, null]'::jsonb, 'sender_name per decoration');
select ok(public.get_my_tree()::text not like '%SECRET_BODY_TEXT%', 'get_my_tree never returns letter body');
reset role;

-- visitor view
select set_config('t.key', (select share_key from public.trees), true);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
set local role authenticated;
select is(
  (public.get_tree_by_key(current_setting('t.key')) ->> 'is_mine')::bool, false, 'is_mine false for visitor');
select is(
  (public.get_tree_by_key(current_setting('t.key')) ->> 'my_sent_count')::int, 2, 'my_sent_count counts visible own');
reset role;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
set local role authenticated;
select is(
  (public.get_tree_by_key(current_setting('t.key')) ->> 'is_mine')::bool, true, 'is_mine true for owner');
reset role;

-- visitor_sees_no_email_no_letters (anon)
set local request.jwt.claims = '{}';
set local role anon;
select ok(
  public.get_tree_by_key(current_setting('t.key'))::text !~ '(secret\.example|SECRET_BODY_TEXT|@)',
  'visitor_sees_no_email_no_letters');
reset role;

-- closed_flag
update public.app_config set write_close_at = now() - interval '1 day';
set local role anon;
select is((public.get_tree_by_key(current_setting('t.key')) ->> 'closed')::bool, true, 'closed_flag');

-- bad_key_rejected (returned as error, so the failure record survives; see migration comment)
select is(public.get_tree_by_key('abc') ->> 'error', 'bad_input', 'bad_key_rejected: short');
select is(public.get_tree_by_key('x'' or 1=1 --aaaaaaaaaa') ->> 'error', 'bad_input', 'bad_key_rejected: injection');

-- rate_limited_after_10 (2 failures so far from this ip; 8 more -> 10)
select is((select count(*)::int from (select public.get_tree_by_key('A' || repeat('b', 20) || i) from generate_series(1, 8) i) x), 8, 'not_found x8');
select throws_ok($$select public.get_tree_by_key('Zzzzzzzzzzzzzzzzzzzzzz')$$, 'P0001', 'rate_limited', 'rate_limited_after_10');
reset role;

select * from finish();
rollback;
