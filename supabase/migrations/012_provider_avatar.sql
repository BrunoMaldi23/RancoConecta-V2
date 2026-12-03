-- Optional public avatar for provider businesses. Existing providers remain valid.
alter table public.providers add column if not exists avatar_url text;

-- Provider owners can update only this additional field; row access remains governed by RLS.
grant update (avatar_url) on public.providers to authenticated;
