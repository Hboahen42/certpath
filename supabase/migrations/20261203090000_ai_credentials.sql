-- A student's own AI provider API key (PRP ai-certs-2): bring-your-own Claude or ChatGPT key, one active provider.
-- The key is encrypted by the CertPath backend (Fernet; the encryption key lives only in the backend's environment)
-- before it is stored, so this table only ever holds ciphertext plus the last 4 characters as a hint.
-- The backend reads and writes this table WITH THE STUDENT'S OWN TOKEN, so RLS limits it to their row. That is also
-- why `key_ciphertext` can't be hidden from the `authenticated` role; the ciphertext is useless without the backend's
-- encryption key. The frontend never selects this table: GET /api/ai/key returns the provider and hint only.

create table public.ai_credentials (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  provider text not null constraint ai_credentials_provider_valid check (provider in ('anthropic', 'openai')),
  key_ciphertext text not null constraint ai_credentials_ciphertext_length check (length(key_ciphertext) between 20 and 4000),
  key_hint text not null constraint ai_credentials_hint_format check (key_hint ~ '^[!-~]{4}$'),
  verified_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ai_credentials enable row level security;

revoke all on table public.ai_credentials from anon, authenticated;
grant select, insert, update, delete on table public.ai_credentials to authenticated;

create policy "Students read their own AI key" on public.ai_credentials
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students save their own AI key" on public.ai_credentials
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students replace their own AI key" on public.ai_credentials
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Students remove their own AI key" on public.ai_credentials
  for delete to authenticated using (user_id = (select auth.uid()));
