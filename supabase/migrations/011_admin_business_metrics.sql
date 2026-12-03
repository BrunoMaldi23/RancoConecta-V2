-- Aggregate operational metrics for the admin dashboard.
-- The function returns only summarized data and is executable by admins only.

create index if not exists analytics_events_created_type_provider_idx
  on public.analytics_events(created_at desc, event_type, provider_id);

create or replace function public.admin_business_metrics(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  period_start timestamptz;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  period_start := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));

  select jsonb_build_object(
    'period_days', greatest(1, least(coalesce(p_days, 30), 365)),
    'period_start', period_start,
    'page_views', (select count(*) from public.analytics_events where event_type = 'page_view' and created_at >= period_start),
    'profile_views', (select count(*) from public.analytics_events where event_type = 'profile_view' and created_at >= period_start),
    'whatsapp_clicks', (select count(*) from public.analytics_events where event_type = 'whatsapp_click' and created_at >= period_start),
    'quotes_sent', (select count(*) from public.analytics_events where event_type = 'quote_sent' and created_at >= period_start),
    'visible_reviews', (select count(*) from public.reviews where is_visible and created_at >= period_start),
    'confirmed_revenue_total_clp', coalesce((select sum(amount_clp) from public.subscription_payments where status = 'approved'), 0),
    'confirmed_revenue_period_clp', coalesce((select sum(amount_clp) from public.subscription_payments where status = 'approved' and paid_at >= period_start), 0),
    'confirmed_payments_total', (select count(*) from public.subscription_payments where status = 'approved'),
    'confirmed_payments_period', (select count(*) from public.subscription_payments where status = 'approved' and paid_at >= period_start),
    'pending_payment_requests', (select count(*) from public.subscription_payments where status in ('pending', 'in_process', 'pending_activation')),
    'active_plan_value_clp', coalesce((
      select sum(sp.price_clp)
      from public.providers p
      join public.subscription_plans sp on sp.code = p.plan_tier
      where p.plan_tier <> 'free' and p.is_active and p.verification_status = 'approved'
        and p.subscription_status = 'active' and p.subscription_expires_at > now()
    ), 0),
    'memberships_by_plan', jsonb_build_object(
      'free', (select count(*) from public.providers p where p.plan_tier = 'free' and p.is_active and p.verification_status = 'approved'),
      'semiannual', (select count(*) from public.providers p where p.plan_tier = 'semiannual' and p.is_active and p.verification_status = 'approved' and p.subscription_status = 'active' and p.subscription_expires_at > now()),
      'annual', (select count(*) from public.providers p where p.plan_tier = 'annual' and p.is_active and p.verification_status = 'approved' and p.subscription_status = 'active' and p.subscription_expires_at > now())
    ),
    'expiring_30_days', (select count(*) from public.providers p where p.plan_tier <> 'free' and p.is_active and p.verification_status = 'approved' and p.subscription_status = 'active' and p.subscription_expires_at > now() and p.subscription_expires_at <= now() + interval '30 days'),
    'expired_memberships', (select count(*) from public.providers p where p.plan_tier <> 'free' and p.is_active and p.verification_status = 'approved' and (p.subscription_status <> 'active' or p.subscription_expires_at is null or p.subscription_expires_at <= now())),
    'top_providers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ranked.id, 'business_name', ranked.business_name, 'slug', ranked.slug,
        'category_name', ranked.category_name, 'location_name', ranked.location_name,
        'profile_views', ranked.profile_views, 'whatsapp_clicks', ranked.whatsapp_clicks, 'quotes_sent', ranked.quotes_sent
      ) order by ranked.profile_views desc, ranked.whatsapp_clicks desc, ranked.business_name)
      from (
        select p.id, p.business_name, p.slug, c.name as category_name, l.name as location_name,
          count(*) filter (where e.event_type = 'profile_view') as profile_views,
          count(*) filter (where e.event_type = 'whatsapp_click') as whatsapp_clicks,
          count(*) filter (where e.event_type = 'quote_sent') as quotes_sent
        from public.analytics_events e
        join public.providers p on p.id = e.provider_id
        left join public.categories c on c.id = p.category_id
        left join public.locations l on l.id = p.main_location_id
        where e.created_at >= period_start and e.event_type in ('profile_view', 'whatsapp_click', 'quote_sent')
          and p.is_active and p.verification_status = 'approved'
          and (p.plan_tier = 'free' or (p.subscription_status = 'active' and p.subscription_expires_at > now()))
        group by p.id, p.business_name, p.slug, c.name, l.name
        order by count(*) filter (where e.event_type = 'profile_view') desc,
          count(*) filter (where e.event_type = 'whatsapp_click') desc, p.business_name
        limit 8
      ) ranked
    ), '[]'::jsonb),
    'providers_by_category', coalesce((
      select jsonb_agg(jsonb_build_object('name', counts.name, 'count', counts.provider_count) order by counts.provider_count desc, counts.name)
      from (
        select c.name, count(*) as provider_count
        from public.providers p join public.categories c on c.id = p.category_id
        where p.is_active and p.verification_status = 'approved'
          and (p.plan_tier = 'free' or (p.subscription_status = 'active' and p.subscription_expires_at > now()))
        group by c.name order by count(*) desc, c.name limit 6
      ) counts
    ), '[]'::jsonb),
    'providers_by_location', coalesce((
      select jsonb_agg(jsonb_build_object('name', counts.name, 'count', counts.provider_count) order by counts.provider_count desc, counts.name)
      from (
        select l.name, count(*) as provider_count
        from public.providers p join public.locations l on l.id = p.main_location_id
        where p.is_active and p.verification_status = 'approved'
          and (p.plan_tier = 'free' or (p.subscription_status = 'active' and p.subscription_expires_at > now()))
        group by l.name order by count(*) desc, l.name limit 6
      ) counts
    ), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function public.admin_business_metrics(integer) from public, anon;
grant execute on function public.admin_business_metrics(integer) to authenticated;
