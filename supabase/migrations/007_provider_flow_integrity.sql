-- Preserve history but close duplicate open checkout/request rows before adding guards.
with ranked_open_payments as (
  select id, row_number() over (partition by provider_id order by created_at desc, id desc) as row_number
  from public.subscription_payments
  where status in ('pending_activation', 'pending', 'in_process')
)
update public.subscription_payments p
set status = 'superseded'
from ranked_open_payments r
where p.id = r.id and r.row_number > 1;

do $$
begin
  if exists (select 1 from public.providers group by owner_id having count(*) > 1) then
    raise exception 'providers contains duplicate owner_id values; consolidate each owner to one provider before applying migration 007';
  end if;
end $$;

create unique index if not exists providers_owner_id_uidx
  on public.providers(owner_id);

create unique index if not exists subscription_payments_one_open_provider_uidx
  on public.subscription_payments(provider_id)
  where status in ('pending_activation', 'pending', 'in_process');

drop policy if exists "Catálogo público lee proveedores activos" on public.providers;
create policy "Catálogo público lee proveedores activos"
  on public.providers for select
  using (
    (
      is_active = true
      and verification_status = 'approved'
      and (
        plan_tier = 'free'
        or (subscription_status = 'active' and subscription_expires_at > now())
      )
    )
    or owner_id = auth.uid()
    or public.is_admin()
  );

update public.notifications
set link_url = '/panel#cotizaciones'
where link_url = '/cuenta/proveedor/cotizaciones';

update public.notifications n
set link_url = '/panel#resenas'
where link_url = '/proveedor'
  and n.type = 'review';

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
  if exists (select 1 from public.subscription_payments where mp_payment_id = p_payment_id) then return false; end if;

  update public.subscription_payments
  set mp_payment_id = p_payment_id, status = 'approved', amount_clp = p_amount_clp,
      billing_rut = coalesce(p_billing_rut, billing_rut), billing_business_name = coalesce(p_billing_business_name, billing_business_name),
      billing_giro = coalesce(p_billing_giro, billing_giro), billing_address = coalesce(p_billing_address, billing_address), paid_at = p_paid_at
  where preference_id = p_preference_id and provider_id = p_provider_id and user_id = p_user_id
    and mp_payment_id is null and status in ('pending', 'in_process')
  returning id into inserted_id;

  if inserted_id is null then
    insert into public.subscription_payments(provider_id,user_id,mp_payment_id,preference_id,plan_type,amount_clp,status,billing_rut,billing_business_name,billing_giro,billing_address,paid_at)
    values(p_provider_id,p_user_id,p_payment_id,p_preference_id,p_plan_type,p_amount_clp,'approved',p_billing_rut,p_billing_business_name,p_billing_giro,p_billing_address,p_paid_at)
    on conflict (mp_payment_id) where mp_payment_id is not null do nothing returning id into inserted_id;
  end if;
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
