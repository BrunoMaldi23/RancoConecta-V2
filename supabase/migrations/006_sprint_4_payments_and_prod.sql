alter table public.profiles add column if not exists avatar_url text;
alter table public.providers add column if not exists subscription_status text not null default 'inactive';
alter table public.providers add column if not exists subscription_expires_at timestamptz;
alter table public.providers add column if not exists billing_rut text;
alter table public.providers add column if not exists billing_business_name text;
alter table public.providers add column if not exists billing_giro text;
alter table public.providers add column if not exists billing_address text;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'subscription_payments'
      and column_name = 'payment_id'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'subscription_payments'
      and column_name = 'mp_payment_id'
  ) then
    alter table public.subscription_payments rename column payment_id to mp_payment_id;
  end if;
end $$;

create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mp_payment_id text unique,
  preference_id text,
  plan_type text not null check (plan_type in ('semiannual', 'annual')),
  amount_clp integer not null,
  status text not null,
  billing_rut text,
  billing_business_name text,
  billing_giro text,
  billing_address text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.subscription_payments add column if not exists mp_payment_id text;
alter table public.subscription_payments add column if not exists preference_id text;
alter table public.subscription_payments add column if not exists billing_rut text;
alter table public.subscription_payments add column if not exists billing_business_name text;
alter table public.subscription_payments add column if not exists billing_giro text;
alter table public.subscription_payments add column if not exists billing_address text;
alter table public.subscription_payments add column if not exists paid_at timestamptz;

create unique index if not exists subscription_payments_mp_payment_id_uidx
  on public.subscription_payments(mp_payment_id)
  where mp_payment_id is not null;

create index if not exists subscription_payments_provider_created_idx on public.subscription_payments(provider_id, created_at desc);
alter table public.subscription_payments enable row level security;
grant select on public.subscription_payments to authenticated;
grant insert on public.subscription_payments to authenticated;
grant all on public.subscription_payments to service_role;
drop policy if exists "Providers read own subscription payments" on public.subscription_payments;
create policy "Providers read own subscription payments" on public.subscription_payments for select to authenticated
using (exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid()));
drop policy if exists "Providers request launch activation" on public.subscription_payments;
create policy "Providers request launch activation" on public.subscription_payments for insert to authenticated
with check (
  status = 'pending_activation' and mp_payment_id is null and amount_clp = 0 and user_id = auth.uid()
  and exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
);

create index if not exists providers_verification_active_idx on public.providers(verification_status, is_active);
create index if not exists providers_category_idx on public.providers(category_id);
create index if not exists providers_location_idx on public.providers(main_location_id);
create index if not exists b2b_quotes_provider_status_idx on public.b2b_quotes(provider_id, status);
create index if not exists reviews_provider_visible_idx on public.reviews(provider_id, is_visible);
create index if not exists notifications_user_read_idx on public.notifications(user_id, is_read);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "Public reads avatars" on storage.objects;
create policy "Public reads avatars" on storage.objects for select using (bucket_id = 'avatars');
drop policy if exists "Users upload own avatar" on storage.objects;
create policy "Users upload own avatar" on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users update own avatar" on storage.objects;
create policy "Users update own avatar" on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users delete own avatar" on storage.objects;
create policy "Users delete own avatar" on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

grant update (avatar_url) on public.profiles to authenticated;

create or replace function public.activate_marketplace_payment(
  p_payment_id text, p_provider_id uuid, p_user_id uuid, p_plan_type text, p_amount_clp integer,
  p_preference_id text, p_paid_at timestamptz, p_billing_rut text, p_billing_business_name text,
  p_billing_giro text, p_billing_address text
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  inserted_id uuid;
  duration interval;
begin
  if p_plan_type not in ('semiannual', 'annual') or p_amount_clp <= 0 then raise exception 'Invalid payment'; end if;
  insert into public.subscription_payments(provider_id,user_id,mp_payment_id,preference_id,plan_type,amount_clp,status,billing_rut,billing_business_name,billing_giro,billing_address,paid_at)
  values(p_provider_id,p_user_id,p_payment_id,p_preference_id,p_plan_type,p_amount_clp,'approved',p_billing_rut,p_billing_business_name,p_billing_giro,p_billing_address,p_paid_at)
  on conflict (mp_payment_id) where mp_payment_id is not null do nothing returning id into inserted_id;
  if inserted_id is null then return false; end if;
  duration := case when p_plan_type = 'annual' then interval '12 months' else interval '6 months' end;
  update public.subscriptions set status='expired' where provider_id=p_provider_id and status='active';
  insert into public.subscriptions(provider_id,plan_tier,amount_clp,payment_provider,external_tx_id,billing_rut,billing_name,status,starts_at,ends_at)
  values(p_provider_id,p_plan_type,p_amount_clp,'mercadopago',p_payment_id,p_billing_rut,p_billing_business_name,'active',now(),now()+duration);
  update public.providers set plan_tier=p_plan_type,plan_expires_at=now()+duration,subscription_status='active',subscription_expires_at=now()+duration,
    billing_rut=p_billing_rut,billing_business_name=p_billing_business_name,billing_giro=p_billing_giro,billing_address=p_billing_address,updated_at=now()
    where id=p_provider_id and owner_id=p_user_id;
  if not found then raise exception 'Provider owner mismatch'; end if;
  insert into public.notifications(user_id,type,title,body,link_url)
  values(p_user_id,'subscription','Membresía activada','Tu pago fue confirmado y el plan quedó activo.','/panel/planes');
  return true;
end; $$;
revoke all on function public.activate_marketplace_payment(text,uuid,uuid,text,integer,text,timestamptz,text,text,text,text) from public, anon, authenticated;
grant execute on function public.activate_marketplace_payment(text,uuid,uuid,text,integer,text,timestamptz,text,text,text,text) to service_role;

create or replace function public.approve_launch_activation(p_request_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  request_row public.subscription_payments%rowtype;
  duration interval;
begin
  select * into request_row from public.subscription_payments where id=p_request_id and status='pending_activation' for update;
  if not found then return false; end if;
  duration := case when request_row.plan_type='annual' then interval '12 months' else interval '6 months' end;
  update public.subscription_payments set status='activated_launch' where id=p_request_id;
  update public.subscriptions set status='expired' where provider_id=request_row.provider_id and status='active';
  insert into public.subscriptions(provider_id,plan_tier,amount_clp,payment_provider,external_tx_id,billing_rut,billing_name,status,starts_at,ends_at)
  values(request_row.provider_id,request_row.plan_type,0,'launch_free','launch-'||p_request_id::text,request_row.billing_rut,request_row.billing_business_name,'active',now(),now()+duration);
  update public.providers set plan_tier=request_row.plan_type,plan_expires_at=now()+duration,subscription_status='active',subscription_expires_at=now()+duration,
    billing_rut=request_row.billing_rut,billing_business_name=request_row.billing_business_name,billing_giro=request_row.billing_giro,billing_address=request_row.billing_address,updated_at=now()
    where id=request_row.provider_id and owner_id=request_row.user_id;
  if not found then raise exception 'Provider owner mismatch'; end if;
  insert into public.notifications(user_id,type,title,body,link_url)
  values(request_row.user_id,'subscription','Membresía de lanzamiento activada','Tu plan de lanzamiento quedó activo.','/panel/planes');
  return true;
end; $$;
revoke all on function public.approve_launch_activation(uuid) from public, anon, authenticated;
grant execute on function public.approve_launch_activation(uuid) to service_role;