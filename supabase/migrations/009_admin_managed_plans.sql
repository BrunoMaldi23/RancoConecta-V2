create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('free', 'semiannual', 'annual')),
  name text not null,
  price_clp integer not null default 0 check (price_clp >= 0),
  billing_period_label text not null default 'Sin costo',
  duration_days integer not null default 0 check (duration_days >= 0),
  tagline text not null default '',
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  badge_text text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.subscription_plans add column if not exists id uuid not null default gen_random_uuid();
alter table public.subscription_plans add column if not exists code text;
alter table public.subscription_plans add column if not exists name text not null default '';
alter table public.subscription_plans add column if not exists price_clp integer not null default 0;
alter table public.subscription_plans add column if not exists billing_period_label text not null default 'Sin costo';
alter table public.subscription_plans add column if not exists duration_days integer not null default 0;
alter table public.subscription_plans add column if not exists tagline text not null default '';
alter table public.subscription_plans add column if not exists features jsonb not null default '[]'::jsonb;
alter table public.subscription_plans add column if not exists badge_text text;
alter table public.subscription_plans add column if not exists is_featured boolean not null default false;
alter table public.subscription_plans add column if not exists is_active boolean not null default true;
alter table public.subscription_plans add column if not exists sort_order integer not null default 0;
alter table public.subscription_plans add column if not exists updated_at timestamptz not null default now();

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.subscription_plans'::regclass and contype = 'p') then
    alter table public.subscription_plans add constraint subscription_plans_pkey primary key (id);
  end if;
end $$;

create unique index if not exists subscription_plans_code_uidx on public.subscription_plans(code);
create index if not exists subscription_plans_active_order_idx on public.subscription_plans(is_active, sort_order);

alter table public.subscription_payments
  add column if not exists duration_days integer not null default 0 check (duration_days >= 0);

alter table public.subscription_plans enable row level security;
drop policy if exists "Public reads active subscription plans" on public.subscription_plans;
create policy "Public reads active subscription plans"
  on public.subscription_plans for select to anon, authenticated
  using (is_active = true);
drop policy if exists "Admins manage subscription plans" on public.subscription_plans;
create policy "Admins manage subscription plans"
  on public.subscription_plans for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
grant select on public.subscription_plans to anon, authenticated;
grant insert, update, delete on public.subscription_plans to authenticated;

insert into public.subscription_plans (code, name, price_clp, billing_period_label, duration_days, tagline, features, badge_text, is_featured, is_active, sort_order)
values
  ('free', 'Base', 0, 'Sin costo', 0, 'Una presencia local para comenzar.', '["Ficha pública del negocio", "Datos de contacto y cobertura", "Recepción de consultas"]'::jsonb, null, false, true, 0),
  ('semiannual', 'Semestral', 24000, '6 meses', 180, 'Más presencia durante la temporada.', '["Mayor visibilidad en el directorio", "Portafolio de trabajos", "Gestión de cotizaciones y reseñas"]'::jsonb, 'Más elegido', true, true, 1),
  ('annual', 'Anual', 39000, '1 año', 365, 'Visibilidad ampliada durante todo el año.', '["Todos los beneficios del plan semestral", "Presencia continua durante 12 meses", "Mejor valor anual"]'::jsonb, 'Mejor valor', false, true, 2)
on conflict (code) do nothing;

create or replace function public.admin_update_subscription_plan(
  p_plan_id uuid,
  p_name text,
  p_price_clp integer,
  p_billing_period_label text,
  p_duration_days integer,
  p_tagline text,
  p_features jsonb,
  p_badge_text text,
  p_is_featured boolean,
  p_is_active boolean,
  p_sort_order integer
) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  plan_row public.subscription_plans%rowtype;
  plan_code text;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if p_price_clp < 0 or p_duration_days < 0 or p_sort_order < 0 or jsonb_typeof(p_features) <> 'array' then
    raise exception 'Invalid plan values';
  end if;
  select code into plan_code from public.subscription_plans where id = p_plan_id;
  if not found then return false; end if;
  if (plan_code = 'free' and (p_price_clp <> 0 or p_duration_days <> 0))
     or (plan_code <> 'free' and p_duration_days = 0) then
    raise exception 'Invalid plan price or duration';
  end if;

  update public.subscription_plans
  set name = p_name, price_clp = p_price_clp, billing_period_label = p_billing_period_label,
      duration_days = p_duration_days, tagline = p_tagline, features = p_features,
      badge_text = nullif(trim(p_badge_text), ''), is_featured = p_is_featured,
      is_active = p_is_active, sort_order = p_sort_order, updated_at = now()
  where id = p_plan_id
  returning * into plan_row;
  if not found then return false; end if;

  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'update', 'subscription_plan', plan_row.id::text,
    jsonb_build_object('code', plan_row.code, 'name', plan_row.name, 'price_clp', plan_row.price_clp,
      'billing_period_label', plan_row.billing_period_label, 'duration_days', plan_row.duration_days,
      'is_active', plan_row.is_active, 'is_featured', plan_row.is_featured));
  return true;
end; $$;
revoke all on function public.admin_update_subscription_plan(uuid,text,integer,text,integer,text,jsonb,text,boolean,boolean,integer) from public, anon;
grant execute on function public.admin_update_subscription_plan(uuid,text,integer,text,integer,text,jsonb,text,boolean,boolean,integer) to authenticated;

create or replace function public.activate_marketplace_payment(
  p_payment_id text, p_provider_id uuid, p_user_id uuid, p_plan_type text, p_amount_clp integer,
  p_preference_id text, p_paid_at timestamptz, p_billing_rut text, p_billing_business_name text,
  p_billing_giro text, p_billing_address text
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  inserted_id uuid;
  duration interval;
  plan_duration integer;
  recorded_amount integer;
  has_request boolean := false;
begin
  if p_plan_type not in ('semiannual', 'annual') or p_amount_clp <= 0 then raise exception 'Invalid payment'; end if;
  if exists (select 1 from public.subscription_payments where mp_payment_id = p_payment_id) then return false; end if;

  select duration_days, amount_clp into plan_duration, recorded_amount
  from public.subscription_payments
  where preference_id = p_preference_id and provider_id = p_provider_id and user_id = p_user_id
  order by created_at desc limit 1 for update;
  has_request := found;
  if has_request and recorded_amount <> p_amount_clp then raise exception 'Payment amount mismatch'; end if;

  if plan_duration is null or plan_duration <= 0 then
    select duration_days into plan_duration from public.subscription_plans where code = p_plan_type;
  end if;
  if plan_duration is null or plan_duration <= 0 then
    plan_duration := case when p_plan_type = 'annual' then 365 else 180 end;
  end if;
  duration := make_interval(days => plan_duration);

  update public.subscription_payments
  set mp_payment_id = p_payment_id, status = 'approved', amount_clp = p_amount_clp,
      billing_rut = coalesce(p_billing_rut, billing_rut), billing_business_name = coalesce(p_billing_business_name, billing_business_name),
      billing_giro = coalesce(p_billing_giro, billing_giro), billing_address = coalesce(p_billing_address, billing_address), paid_at = p_paid_at
  where preference_id = p_preference_id and provider_id = p_provider_id and user_id = p_user_id
    and mp_payment_id is null and status in ('pending', 'in_process')
  returning id into inserted_id;
  if inserted_id is null then
    insert into public.subscription_payments(provider_id,user_id,mp_payment_id,preference_id,plan_type,amount_clp,status,billing_rut,billing_business_name,billing_giro,billing_address,paid_at,duration_days)
    values(p_provider_id,p_user_id,p_payment_id,p_preference_id,p_plan_type,p_amount_clp,'approved',p_billing_rut,p_billing_business_name,p_billing_giro,p_billing_address,p_paid_at,plan_duration)
    on conflict (mp_payment_id) where mp_payment_id is not null do nothing returning id into inserted_id;
  end if;
  if inserted_id is null then return false; end if;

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
  plan_duration integer;
  duration interval;
begin
  select * into request_row from public.subscription_payments where id=p_request_id and status='pending_activation' for update;
  if not found then return false; end if;
  plan_duration := request_row.duration_days;
  if plan_duration is null or plan_duration <= 0 then
    select duration_days into plan_duration from public.subscription_plans where code=request_row.plan_type;
  end if;
  if plan_duration is null or plan_duration <= 0 then plan_duration := case when request_row.plan_type='annual' then 365 else 180 end; end if;
  duration := make_interval(days => plan_duration);
  update public.subscription_payments set status='activated_launch', duration_days=plan_duration where id=p_request_id;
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
