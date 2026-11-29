-- Grants are separate from RLS policies. These privileges let the existing
-- owner/admin policies govern the authenticated workspace through PostgREST.
grant select on table public.profiles to authenticated;
grant insert on table public.providers to authenticated;
grant insert on table public.b2b_quotes to anon, authenticated;
grant select, insert, delete on table public.saved_providers to authenticated;
grant select, update on table public.notifications to authenticated;
grant select, insert, update, delete on table public.provider_photos to authenticated;
grant select, insert, update, delete on table public.provider_services to authenticated;
grant select on table public.b2b_quotes to authenticated;
grant update (status, updated_at) on table public.b2b_quotes to authenticated;
grant select, insert on table public.reviews to authenticated;
grant update (provider_reply) on table public.reviews to authenticated;
grant select on table public.subscriptions to authenticated;
grant insert on table public.subscriptions to authenticated;
grant select on table public.analytics_events to authenticated;
grant insert on table public.analytics_events to anon, authenticated;
grant select, insert, update, delete on table public.locations, public.categories to authenticated;

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created_at
  on public.admin_audit_logs(created_at desc);

alter table public.admin_audit_logs enable row level security;

drop policy if exists "Admins read audit log" on public.admin_audit_logs;
create policy "Admins read audit log"
  on public.admin_audit_logs for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins record audit log" on public.admin_audit_logs;
create policy "Admins record audit log"
  on public.admin_audit_logs for insert to authenticated
  with check (public.is_admin() and actor_id = auth.uid());

grant select, insert on table public.admin_audit_logs to authenticated;

drop policy if exists "Providers request a pending membership" on public.subscriptions;
create policy "Providers request a pending membership"
  on public.subscriptions for insert to authenticated
  with check (
    status = 'pending'
    and payment_provider = 'pending'
    and starts_at is null
    and ends_at is null
    and external_tx_id is null
    and exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  );
