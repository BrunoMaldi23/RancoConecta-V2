-- Segmenta planes de membresía y conserva los códigos heredados.
alter table public.subscription_plans
  add column if not exists segment text not null default 'all';

alter table public.providers drop constraint if exists providers_plan_tier_check;
alter table public.providers add constraint providers_plan_tier_check check (plan_tier ~ '^[a-z][a-z0-9_]{1,49}$');
alter table public.subscriptions drop constraint if exists subscriptions_plan_tier_check;
alter table public.subscriptions add constraint subscriptions_plan_tier_check check (plan_tier ~ '^[a-z][a-z0-9_]{1,49}$');

do $$
declare constraint_row record;
begin
  for constraint_row in
    select conname from pg_constraint
    where conrelid = 'public.subscription_plans'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%code%'
  loop
    execute format('alter table public.subscription_plans drop constraint %I', constraint_row.conname);
  end loop;
end $$;

alter table public.subscription_plans
  drop constraint if exists subscription_plans_code_format_check,
  drop constraint if exists subscription_plans_segment_check;
alter table public.subscription_plans
  add constraint subscription_plans_code_format_check check (code ~ '^[a-z][a-z0-9_]{1,49}$'),
  add constraint subscription_plans_segment_check check (segment in ('all', 'oficios', 'empresas'));

do $$
declare constraint_row record;
begin
  for constraint_row in
    select conname from pg_constraint
    where conrelid = 'public.subscription_payments'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%plan_type%'
  loop
    execute format('alter table public.subscription_payments drop constraint %I', constraint_row.conname);
  end loop;
end $$;

alter table public.subscription_payments
  drop constraint if exists subscription_payments_plan_type_check;
alter table public.subscription_payments
  add constraint subscription_payments_plan_type_check check (plan_type ~ '^[a-z][a-z0-9_]{1,49}$' and plan_type <> 'free');

update public.subscription_plans set is_active = false, updated_at = now()
where code in ('semiannual', 'annual', 'semestral') and code <> 'free'
  and not exists (select 1 from public.subscription_plans where code in ('oficio_semestral', 'oficio_anual', 'empresa_semestral', 'empresa_anual'));

insert into public.subscription_plans
  (code, segment, name, price_clp, billing_period_label, duration_days, tagline, features, badge_text, is_featured, is_active, sort_order)
values
  ('free', 'all', 'Base', 0, 'Sin costo', 0, 'Una presencia local para comenzar.',
    '["Ficha pública del negocio", "Datos de contacto y cobertura", "Recepción de consultas"]'::jsonb, null, false, true, 0),
  ('oficio_semestral', 'oficios', 'Oficio Semestral', 24000, '6 meses', 180, 'Más presencia para impulsar tu trabajo independiente.',
    '["Visibilidad ampliada en búsquedas", "Galería de trabajos", "Gestión de cotizaciones B2B y reseñas"]'::jsonb, 'Más elegido', true, true, 1),
  ('oficio_anual', 'oficios', 'Oficio Anual', 39000, '1 año', 365, 'Mantén tu oficio visible durante todo el año.',
    '["Visibilidad ampliada durante 12 meses", "Galería de trabajos", "Cotizaciones, reseñas y reportes de actividad"]'::jsonb, 'Mejor valor', false, true, 2),
  ('empresa_semestral', 'empresas', 'Empresa Semestral', 69000, '6 meses', 180, 'Presencia local para empresas, turismo y hospedaje.',
    '["Visibilidad destacada en búsquedas", "Galería comercial y de servicios", "Cotizaciones B2B, reseñas y reportes"]'::jsonb, 'Más elegido', true, true, 3),
  ('empresa_anual', 'empresas', 'Empresa Anual', 119000, '1 año', 365, 'Una vitrina activa para todo el año comercial.',
    '["Visibilidad ampliada durante 12 meses", "Galería comercial y de servicios", "Cotizaciones B2B, reseñas y reportes"]'::jsonb, 'Mejor valor', false, true, 4)
on conflict (code) do nothing;

create or replace function public.admin_save_subscription_plan(
  p_plan_id uuid,
  p_code text,
  p_segment text,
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
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  saved public.subscription_plans%rowtype;
  effective_code text;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  effective_code := p_code;
  if p_plan_id is not null then
    select code into effective_code from public.subscription_plans where id=p_plan_id;
    if not found then return null; end if;
    if p_code <> effective_code then raise exception 'Plan code cannot be changed'; end if;
  end if;
  if p_segment not in ('all', 'oficios', 'empresas')
     or effective_code !~ '^[a-z][a-z0-9_]{1,49}$'
     or length(trim(p_name)) < 2
     or p_price_clp < 0
     or p_duration_days < 0
     or p_sort_order < 0
     or jsonb_typeof(p_features) <> 'array'
     or (effective_code = 'free' and (p_price_clp <> 0 or p_duration_days <> 0 or p_segment <> 'all'))
     or (effective_code <> 'free' and (p_price_clp <= 0 or p_duration_days = 0)) then
    raise exception 'Invalid plan values';
  end if;

  if p_plan_id is null then
    insert into public.subscription_plans(code,segment,name,price_clp,billing_period_label,duration_days,tagline,features,badge_text,is_featured,is_active,sort_order,updated_at)
    values(p_code,p_segment,trim(p_name),p_price_clp,trim(p_billing_period_label),p_duration_days,trim(p_tagline),p_features,nullif(trim(p_badge_text),''),p_is_featured,p_is_active,p_sort_order,now())
    returning * into saved;
  else
    update public.subscription_plans
    set segment=p_segment,name=trim(p_name),price_clp=p_price_clp,billing_period_label=trim(p_billing_period_label),duration_days=p_duration_days,
        tagline=trim(p_tagline),features=p_features,badge_text=nullif(trim(p_badge_text),''),is_featured=p_is_featured,is_active=p_is_active,sort_order=p_sort_order,updated_at=now()
    where id=p_plan_id returning * into saved;
    if not found then return null; end if;
  end if;

  insert into public.admin_audit_logs(actor_id,action,entity_type,entity_id,details)
  values(auth.uid(),case when p_plan_id is null then 'create' else 'update' end,'subscription_plan',saved.id::text,
    jsonb_build_object('code',saved.code,'name',saved.name,'segment',saved.segment,'price_clp',saved.price_clp,'duration_days',saved.duration_days,'is_active',saved.is_active));
  return saved.id;
end; $$;
revoke all on function public.admin_save_subscription_plan(uuid,text,text,text,integer,text,integer,text,jsonb,text,boolean,boolean,integer) from public,anon;
grant execute on function public.admin_save_subscription_plan(uuid,text,text,text,integer,text,integer,text,jsonb,text,boolean,boolean,integer) to authenticated;

create or replace function public.admin_update_provider_membership(
  p_provider_id uuid, p_plan_tier text, p_expires_on date
) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  provider_row public.providers%rowtype;
  plan_row public.subscription_plans%rowtype;
  next_expiry timestamptz;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if p_plan_tier !~ '^[a-z][a-z0-9_]{1,49}$' then raise exception 'Invalid plan'; end if;
  select * into provider_row from public.providers where id = p_provider_id for update;
  if not found then return false; end if;

  if p_plan_tier = 'free' then
    next_expiry := null;
  else
    if p_expires_on is null or p_expires_on < (now() at time zone 'America/Santiago')::date then raise exception 'Expiry must be in the future'; end if;
    select * into plan_row from public.subscription_plans where code = p_plan_tier and is_active = true;
    if not found then raise exception 'Plan unavailable'; end if;
    next_expiry := ((p_expires_on + 1)::timestamp at time zone 'America/Santiago') - interval '1 second';
  end if;

  update public.subscriptions set status = 'expired' where provider_id = p_provider_id and status = 'active';
  if p_plan_tier <> 'free' then
    insert into public.subscriptions(provider_id, plan_tier, amount_clp, payment_provider, external_tx_id, status, starts_at, ends_at)
    values (p_provider_id, p_plan_tier, plan_row.price_clp, 'admin', 'admin-' || gen_random_uuid()::text, 'active', now(), next_expiry);
  end if;
  update public.providers
  set plan_tier = p_plan_tier, plan_expires_at = next_expiry,
      subscription_status = case when p_plan_tier = 'free' then 'inactive' else 'active' end,
      subscription_expires_at = next_expiry, updated_at = now()
  where id = p_provider_id;
  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'update', 'provider_membership', p_provider_id::text,
    jsonb_build_object('from_plan', provider_row.plan_tier, 'to_plan', p_plan_tier,
      'previous_expiry', provider_row.subscription_expires_at, 'expires_at', next_expiry));
  return true;
end; $$;
revoke all on function public.admin_update_provider_membership(uuid,text,date) from public, anon;
grant execute on function public.admin_update_provider_membership(uuid,text,date) to authenticated;

create or replace function public.activate_marketplace_payment(
  p_payment_id text, p_provider_id uuid, p_user_id uuid, p_plan_type text, p_amount_clp integer,
  p_preference_id text, p_paid_at timestamptz, p_billing_rut text, p_billing_business_name text,
  p_billing_giro text, p_billing_address text
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  payment_row public.subscription_payments%rowtype;
  inserted_id uuid;
  plan_duration integer;
begin
  if p_plan_type = 'free' or p_amount_clp <= 0 then raise exception 'Invalid payment'; end if;
  if exists(select 1 from public.subscription_payments where mp_payment_id=p_payment_id) then return false; end if;

  select * into payment_row from public.subscription_payments
  where preference_id=p_preference_id and provider_id=p_provider_id and user_id=p_user_id
    and plan_type=p_plan_type and status in ('pending','in_process')
  order by created_at desc limit 1 for update;
  if not found then raise exception 'Payment request not found'; end if;
  if payment_row.amount_clp <> p_amount_clp then raise exception 'Payment amount mismatch'; end if;

  plan_duration := payment_row.duration_days;
  if plan_duration is null or plan_duration <= 0 then
    select duration_days into plan_duration from public.subscription_plans where code=p_plan_type;
  end if;
  if plan_duration is null or plan_duration <= 0 then raise exception 'Invalid plan duration'; end if;

  update public.subscription_payments
  set mp_payment_id=p_payment_id,status='approved',paid_at=p_paid_at,
      billing_rut=coalesce(p_billing_rut,billing_rut),
      billing_business_name=coalesce(p_billing_business_name,billing_business_name),
      billing_giro=coalesce(p_billing_giro,billing_giro),billing_address=coalesce(p_billing_address,billing_address)
  where id=payment_row.id and mp_payment_id is null
  returning id into inserted_id;
  if inserted_id is null then return false; end if;

  update public.subscriptions set status='expired' where provider_id=p_provider_id and status='active';
  insert into public.subscriptions(provider_id,plan_tier,amount_clp,payment_provider,external_tx_id,billing_rut,billing_name,status,starts_at,ends_at)
  values(p_provider_id,p_plan_type,p_amount_clp,'mercadopago',p_payment_id,p_billing_rut,p_billing_business_name,'active',now(),now()+make_interval(days=>plan_duration));
  update public.providers set plan_tier=p_plan_type,plan_expires_at=now()+make_interval(days=>plan_duration),subscription_status='active',subscription_expires_at=now()+make_interval(days=>plan_duration),
    billing_rut=p_billing_rut,billing_business_name=p_billing_business_name,billing_giro=p_billing_giro,billing_address=p_billing_address,updated_at=now()
  where id=p_provider_id and owner_id=p_user_id;
  if not found then raise exception 'Provider owner mismatch'; end if;
  insert into public.notifications(user_id,type,title,body,link_url)
  values(p_user_id,'subscription','Membresía activada','Tu pago fue confirmado y el plan quedó activo.','/panel/planes');
  return true;
end; $$;
revoke all on function public.activate_marketplace_payment(text,uuid,uuid,text,integer,text,timestamptz,text,text,text,text) from public,anon,authenticated;
grant execute on function public.activate_marketplace_payment(text,uuid,uuid,text,integer,text,timestamptz,text,text,text,text) to service_role;
