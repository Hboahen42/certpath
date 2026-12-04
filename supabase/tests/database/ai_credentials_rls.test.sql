-- RLS + constraint tests for public.ai_credentials (PRP ai-certs-2). Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'key-a@example.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-0000000000b2', 'key-b@example.test', 'authenticated', 'authenticated');

select ok((select relrowsecurity from pg_class where oid = 'public.ai_credentials'::regclass), 'RLS is enabled');

-- ================= Student A =================
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select lives_ok($$insert into public.ai_credentials (provider, key_ciphertext, key_hint)
  values ('anthropic', 'gAAAAABciphertext-for-student-a-0001', '7Q2x')$$, 'A saves a key (user_id defaults to A)');
select is((select user_id::text from public.ai_credentials), 'aaaaaaaa-0000-0000-0000-0000000000a1', 'user_id came from the session');
select throws_ok($$insert into public.ai_credentials (provider, key_ciphertext, key_hint)
  values ('openai', 'gAAAAABciphertext-for-student-a-0002', 'abcd')$$, '23505', null, 'One key per student');
select lives_ok($$update public.ai_credentials set provider = 'openai', key_ciphertext = 'gAAAAABreplacement-ciphertext-0003', key_hint = 'wxyz'$$,
  'A replaces their key');
select throws_ok($$update public.ai_credentials set provider = 'gemini'$$, '23514', null, 'Unknown provider rejected');
select throws_ok($$update public.ai_credentials set key_hint = 'too-long'$$, '23514', null, 'Hint must be 4 characters');
select throws_ok($$update public.ai_credentials set key_ciphertext = 'short'$$, '23514', null, 'Ciphertext length checked');

-- ================= Student B =================
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
select is_empty($$select * from public.ai_credentials$$, 'B cannot see A''s key');
select results_eq($$with u as (update public.ai_credentials set key_hint = 'hack' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'B cannot change A''s key');
select results_eq($$with d as (delete from public.ai_credentials returning 1) select count(*)::int from d$$,
  $$values (0)$$, 'B cannot delete A''s key');

-- ================= Anonymous =================
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.ai_credentials$$, '42501', null, 'anon cannot read keys');

-- ================= Cascade (as postgres) =================
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-0000000000a1';
select is((select count(*)::int from public.ai_credentials), 0, 'Deleting the account deletes the key');

select * from finish();
rollback;
