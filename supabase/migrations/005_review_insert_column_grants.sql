-- Keep review authoring limited to fields accepted by the public review form.
-- RLS validates row ownership; column grants prevent forged moderation metadata.
revoke insert on table public.reviews from authenticated;
grant insert (
  provider_id,
  author_id,
  is_b2b_company,
  service_hired,
  rating_overall,
  rating_quality,
  rating_punctuality,
  rating_communication,
  rating_value,
  comment
) on table public.reviews to authenticated;

-- Provider registration must not let a user insert moderation, ranking or plan fields.
revoke insert on table public.providers from authenticated;
grant insert (
  id,
  owner_id,
  business_name,
  slug,
  category_id,
  main_location_id,
  coverage_location_ids,
  description,
  years_experience,
  phone_whatsapp,
  rut_company,
  emits_invoice
) on table public.providers to authenticated;

-- Notification recipients can acknowledge items but cannot rewrite their content.
revoke update on table public.notifications from authenticated;
grant update (is_read) on table public.notifications to authenticated;

-- Public quote forms may write contact/request data only; ownership and status
-- fields are set by auth context and database defaults.
revoke insert on table public.b2b_quotes from anon, authenticated;
grant insert (
  provider_id,
  requester_id,
  client_type,
  company_or_name,
  requester_email,
  requester_phone,
  location_id,
  urgency,
  requires_invoice,
  details
) on table public.b2b_quotes to anon, authenticated;

drop policy if exists "Cualquiera puede enviar cotización B2B" on public.b2b_quotes;
create policy "Cualquiera puede enviar cotización B2B"
  on public.b2b_quotes for insert
  with check (requester_id is not distinct from auth.uid());

-- Membership requests use a server-approved price and a pending-only state.
revoke insert on table public.subscriptions from authenticated;
grant insert (
  provider_id,
  plan_tier,
  amount_clp,
  payment_provider,
  billing_rut,
  billing_name,
  status
) on table public.subscriptions to authenticated;

drop policy if exists "Providers request a pending membership" on public.subscriptions;
create policy "Providers request a pending membership"
  on public.subscriptions for insert to authenticated
  with check (
    status = 'pending'
    and payment_provider = 'pending'
    and starts_at is null
    and ends_at is null
    and external_tx_id is null
    and amount_clp = case plan_tier when 'semiannual' then 24000 when 'annual' then 39000 else -1 end
    and exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  );
