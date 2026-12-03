-- Admin workflow: atomic mutations with their audit trail and paginated queues.

-- Payment activation writes subscription notifications; allow that type in the
-- original notifications constraint before enabling the admin RPCs.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check check (type in ('quote', 'review', 'system', 'subscription'));

drop policy if exists "Admins read all subscription payments" on public.subscription_payments;
create policy "Admins read all subscription payments"
  on public.subscription_payments for select to authenticated
  using (public.is_admin());

create index if not exists admin_audit_logs_actor_created_idx
  on public.admin_audit_logs(actor_id, created_at desc);
create index if not exists admin_audit_logs_entity_created_idx
  on public.admin_audit_logs(entity_type, created_at desc);

create or replace function public.admin_moderate_provider(
  p_provider_id uuid, p_decision text, p_admin_notes text
) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  next_status text;
  next_active boolean;
  next_verified boolean;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if p_decision not in ('approve', 'reject', 'suspend') then raise exception 'Invalid decision'; end if;
  next_status := case p_decision when 'approve' then 'approved' when 'reject' then 'rejected' else 'suspended' end;
  next_active := p_decision = 'approve';
  next_verified := p_decision = 'approve';

  update public.providers
  set verification_status = next_status,
      is_active = next_active,
      is_verified = next_verified,
      admin_notes = nullif(trim(p_admin_notes), ''),
      updated_at = now()
  where id = p_provider_id;
  if not found then return false; end if;

  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), p_decision, 'provider', p_provider_id::text,
    jsonb_build_object('verification_status', next_status, 'admin_notes', nullif(trim(p_admin_notes), '')));
  return true;
end; $$;
revoke all on function public.admin_moderate_provider(uuid,text,text) from public, anon;
grant execute on function public.admin_moderate_provider(uuid,text,text) to authenticated;

create or replace function public.admin_moderate_review(p_review_id uuid, p_visible boolean)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  update public.reviews set is_visible = p_visible where id = p_review_id;
  if not found then return false; end if;
  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), case when p_visible then 'show' else 'hide' end, 'review', p_review_id::text,
    jsonb_build_object('is_visible', p_visible));
  return true;
end; $$;
revoke all on function public.admin_moderate_review(uuid,boolean) from public, anon;
grant execute on function public.admin_moderate_review(uuid,boolean) to authenticated;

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
  if p_plan_tier not in ('free', 'semiannual', 'annual') then raise exception 'Invalid plan'; end if;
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

  update public.subscriptions set status = 'expired'
  where provider_id = p_provider_id and status = 'active';

  if p_plan_tier <> 'free' then
    insert into public.subscriptions(provider_id, plan_tier, amount_clp, payment_provider, external_tx_id, status, starts_at, ends_at)
    values (p_provider_id, p_plan_tier, plan_row.price_clp, 'admin', 'admin-' || gen_random_uuid()::text, 'active', now(), next_expiry);
  end if;

  update public.providers
  set plan_tier = p_plan_tier,
      plan_expires_at = next_expiry,
      subscription_status = case when p_plan_tier = 'free' then 'inactive' else 'active' end,
      subscription_expires_at = next_expiry,
      updated_at = now()
  where id = p_provider_id;

  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'update', 'provider_membership', p_provider_id::text,
    jsonb_build_object('from_plan', provider_row.plan_tier, 'to_plan', p_plan_tier,
      'previous_expiry', provider_row.subscription_expires_at, 'expires_at', next_expiry));
  return true;
end; $$;
revoke all on function public.admin_update_provider_membership(uuid,text,date) from public, anon;
grant execute on function public.admin_update_provider_membership(uuid,text,date) to authenticated;

create or replace function public.admin_approve_launch_activation(p_request_id uuid)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  request_row public.subscription_payments%rowtype;
  activated boolean;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  select * into request_row from public.subscription_payments
  where id = p_request_id and status = 'pending_activation' for update;
  if not found then return false; end if;

  -- The existing function performs activation, notification and provider updates in this transaction.
  select public.approve_launch_activation(p_request_id) into activated;
  if not activated then return false; end if;
  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'approve', 'subscription_payment', p_request_id::text,
    jsonb_build_object('provider_id', request_row.provider_id, 'plan_type', request_row.plan_type, 'source', 'launch_free'));
  return true;
end; $$;
revoke all on function public.admin_approve_launch_activation(uuid) from public, anon;
grant execute on function public.admin_approve_launch_activation(uuid) to authenticated;

create or replace function public.admin_save_location(
  p_id uuid, p_name text, p_slug text, p_zone text, p_sort_order integer, p_is_active boolean
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  saved_id uuid;
  action_name text;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if length(trim(p_name)) < 2 or length(trim(p_zone)) < 2 or p_sort_order < 0 then raise exception 'Invalid location'; end if;
  if p_id is null then
    insert into public.locations(name, slug, zone, sort_order, is_active)
    values (trim(p_name), p_slug, trim(p_zone), p_sort_order, p_is_active) returning id into saved_id;
    action_name := 'create';
  else
    update public.locations set name=trim(p_name), slug=p_slug, zone=trim(p_zone), sort_order=p_sort_order, is_active=p_is_active
    where id=p_id returning id into saved_id;
    action_name := 'update';
  end if;
  if saved_id is null then return null; end if;
  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), action_name, 'location', saved_id::text, jsonb_build_object('name', trim(p_name), 'is_active', p_is_active));
  return saved_id;
end; $$;
revoke all on function public.admin_save_location(uuid,text,text,text,integer,boolean) from public, anon;
grant execute on function public.admin_save_location(uuid,text,text,text,integer,boolean) to authenticated;

create or replace function public.admin_save_category(
  p_id uuid, p_name text, p_slug text, p_description text, p_icon_name text,
  p_subcategories text[], p_sort_order integer, p_is_active boolean
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  saved_id uuid;
  action_name text;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if length(trim(p_name)) < 2 or length(trim(p_icon_name)) < 1 or p_sort_order < 0 then raise exception 'Invalid category'; end if;
  if p_id is null then
    insert into public.categories(name, slug, description, icon_name, subcategories, sort_order, is_active)
    values (trim(p_name), p_slug, nullif(trim(p_description), ''), p_icon_name, coalesce(p_subcategories, '{}'), p_sort_order, p_is_active) returning id into saved_id;
    action_name := 'create';
  else
    update public.categories set name=trim(p_name), slug=p_slug, description=nullif(trim(p_description), ''), icon_name=p_icon_name,
      subcategories=coalesce(p_subcategories, '{}'), sort_order=p_sort_order, is_active=p_is_active
    where id=p_id returning id into saved_id;
    action_name := 'update';
  end if;
  if saved_id is null then return null; end if;
  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), action_name, 'category', saved_id::text, jsonb_build_object('name', trim(p_name), 'is_active', p_is_active));
  return saved_id;
end; $$;
revoke all on function public.admin_save_category(uuid,text,text,text,text,text[],integer,boolean) from public, anon;
grant execute on function public.admin_save_category(uuid,text,text,text,text,text[],integer,boolean) to authenticated;
