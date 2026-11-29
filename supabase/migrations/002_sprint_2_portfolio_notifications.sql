-- Portfolio images are publicly viewable; only the owning user's folder can be written.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Preserve the acceptance timestamps only when the signup action validated both consents.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  consent_at timestamptz;
begin
  if new.raw_user_meta_data->>'terms_accepted' = 'true'
     and new.raw_user_meta_data->>'privacy_accepted' = 'true' then
    consent_at := now();
  end if;
  insert into public.profiles (id, full_name, email, terms_accepted_at, privacy_accepted_at)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email, consent_at, consent_at);
  return new;
end;
$$;

create policy "Public reads portfolio images"
  on storage.objects for select
  using (bucket_id = 'portfolio');

create policy "Users upload to their portfolio folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'portfolio' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users update their portfolio images"
  on storage.objects for update to authenticated
  using (bucket_id = 'portfolio' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'portfolio' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users delete their portfolio images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'portfolio' and (storage.foldername(name))[1] = auth.uid()::text);

-- RLS controls rows, not individual columns. Keep self-service edits away from role and verification fields.
revoke update on public.profiles from authenticated;
grant update (full_name, phone_whatsapp, notification_prefs) on public.profiles to authenticated;

revoke update on public.providers from authenticated;
grant update (business_name, category_id, main_location_id, coverage_location_ids, description,
  years_experience, phone_whatsapp, rut_company, emits_invoice, updated_at)
  on public.providers to authenticated;

create or replace function public.mark_profile_as_provider()
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.providers where owner_id = auth.uid()
  ) then
    raise exception 'A provider profile is required';
  end if;
  update public.profiles set role = 'provider', updated_at = now() where id = auth.uid();
end;
$$;

revoke all on function public.mark_profile_as_provider() from public;
grant execute on function public.mark_profile_as_provider() to authenticated;

create or replace function public.notify_provider_on_quote()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  provider_owner uuid;
begin
  select owner_id into provider_owner from public.providers where id = new.provider_id;
  if provider_owner is not null then
    insert into public.notifications (user_id, type, title, body, link_url)
    values (provider_owner, 'quote', 'Nueva solicitud de cotización', 'Recibiste una nueva solicitud para ' || new.company_or_name || '.', '/cuenta/proveedor/cotizaciones');
  end if;
  return new;
end;
$$;

create trigger on_quote_created_notify_provider
  after insert on public.b2b_quotes
  for each row execute function public.notify_provider_on_quote();

create or replace function public.notify_provider_on_review()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  provider_owner uuid;
begin
  select owner_id into provider_owner from public.providers where id = new.provider_id;
  if provider_owner is not null then
    insert into public.notifications (user_id, type, title, body, link_url)
    values (provider_owner, 'review', 'Nueva reseña', 'Recibiste una reseña de ' || new.rating_overall || ' estrellas.', '/proveedor');
  end if;
  return new;
end;
$$;

create trigger on_review_created_notify_provider
  after insert on public.reviews
  for each row execute function public.notify_provider_on_review();
