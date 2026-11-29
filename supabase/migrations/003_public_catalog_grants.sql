-- RLS policies do not grant table privileges. PostgREST needs both.
-- Apply this to projects where the schema and policies already exist.
grant select on table
  public.locations,
  public.categories,
  public.providers,
  public.provider_photos
to anon, authenticated;

-- Authenticated users can read and manage their own saved providers under RLS.
grant select, insert, delete on table public.saved_providers to authenticated;
