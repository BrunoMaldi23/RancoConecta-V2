-- ============================================================================
-- RancoConecta — Esquema Inicial, Triggers y Row Level Security (RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PERFILES DE USUARIO (vinculado a auth.users)
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone_whatsapp text,
  role text not null default 'user' check (role in ('user', 'provider', 'admin')),
  notification_prefs jsonb not null default '{"quotes": true, "reviews": true, "system": true}'::jsonb,
  terms_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. UBICACIONES (CRUD Admin — Cuenca del Lago Ranco)
-- ----------------------------------------------------------------------------
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  zone text not null default 'Cuenca del Ranco',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. CATEGORÍAS (CRUD Admin)
-- ----------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  icon_name text not null default 'Briefcase',
  subcategories text[] not null default '{}',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. PROVEEDORES / COMERCIOS / OFICIOS
-- ----------------------------------------------------------------------------
create table public.providers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  business_name text not null,
  slug text not null unique,
  category_id uuid not null references public.categories(id) on delete restrict,
  main_location_id uuid not null references public.locations(id) on delete restrict,
  coverage_location_ids uuid[] not null default '{}',
  description text not null default '',
  years_experience int not null default 0,
  phone_whatsapp text not null,
  rut_company text,
  emits_invoice boolean not null default false,
  is_verified boolean not null default false,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected', 'suspended')),
  admin_notes text,
  plan_tier text not null default 'free' check (plan_tier in ('free', 'semiannual', 'annual')),
  plan_expires_at timestamptz,
  rating_avg numeric(3,2) not null default 0.00,
  reviews_count int not null default 0,
  profile_completion int not null default 20,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_providers_category on public.providers(category_id) where is_active = true;
create index idx_providers_location on public.providers(main_location_id) where is_active = true;
create index idx_providers_ranking on public.providers(is_verified desc, plan_tier desc, rating_avg desc);

-- ----------------------------------------------------------------------------
-- 5. GALERÍA DE TRABAJOS (Lightbox y portada)
-- ----------------------------------------------------------------------------
create table public.provider_photos (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  storage_path text not null,
  caption text,
  is_cover boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index idx_provider_photos_provider on public.provider_photos(provider_id, sort_order);

-- ----------------------------------------------------------------------------
-- 6. SERVICIOS Y TARIFAS REFERENCIALES
-- ----------------------------------------------------------------------------
create table public.provider_services (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  title text not null,
  description text,
  pricing_type text not null default 'on_site_quote' check (pricing_type in ('from_price', 'on_site_quote', 'monthly_plan')),
  reference_price int,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index idx_provider_services_provider on public.provider_services(provider_id, sort_order);

-- ----------------------------------------------------------------------------
-- 7. COTIZACIONES B2B Y SOLICITUDES DE SERVICIO
-- ----------------------------------------------------------------------------
create table public.b2b_quotes (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  requester_id uuid references public.profiles(id) on delete set null,
  client_type text not null default 'company_b2b' check (client_type in ('company_b2b', 'individual')),
  company_or_name text not null,
  requester_email text not null,
  requester_phone text not null,
  location_id uuid references public.locations(id) on delete set null,
  urgency text not null default 'this_week' check (urgency in ('urgent', 'this_week', 'flexible')),
  requires_invoice boolean not null default false,
  details text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'answered', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_b2b_quotes_provider on public.b2b_quotes(provider_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. RESEÑAS Y VALORACIONES
-- ----------------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  is_b2b_company boolean not null default false,
  service_hired text,
  rating_overall smallint not null check (rating_overall between 1 and 5),
  rating_quality smallint not null check (rating_quality between 1 and 5),
  rating_punctuality smallint not null check (rating_punctuality between 1 and 5),
  rating_communication smallint not null check (rating_communication between 1 and 5),
  rating_value smallint not null check (rating_value between 1 and 5),
  comment text not null,
  provider_reply text,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create index idx_reviews_provider on public.reviews(provider_id, created_at desc) where is_visible = true;

-- ----------------------------------------------------------------------------
-- 9. GUARDADOS / FAVORITOS
-- ----------------------------------------------------------------------------
create table public.saved_providers (
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, provider_id)
);

-- ----------------------------------------------------------------------------
-- 10. NOTIFICACIONES, SUSCRIPCIONES Y MÉTRICAS (CONTADORES ADMIN)
-- ----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'system' check (type in ('quote', 'review', 'system')),
  title text not null,
  body text not null,
  link_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_notifications_user on public.notifications(user_id, is_read, created_at desc);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  plan_tier text not null check (plan_tier in ('semiannual', 'annual')),
  amount_clp int not null,
  payment_provider text not null,
  external_tx_id text,
  billing_rut text,
  billing_name text,
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid references public.providers(id) on delete set null,
  event_type text not null check (event_type in ('page_view', 'profile_view', 'whatsapp_click', 'quote_sent')),
  created_at timestamptz not null default now()
);

create index idx_analytics_events_type_date on public.analytics_events(event_type, created_at desc);

-- ============================================================================
-- FUNCIONES Y TRIGGERS AUTOMÁTICOS
-- ============================================================================

-- 1. Crear perfil automáticamente al registrarse en Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, terms_accepted_at, privacy_accepted_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    now(),
    now()
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Recalcular promedio y total de reseñas en providers
create or replace function public.recalculate_provider_rating()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  target_provider_id uuid;
begin
  target_provider_id := coalesce(new.provider_id, old.provider_id);

  update public.providers
  set
    rating_avg = coalesce((
      select round(avg(rating_overall)::numeric, 2)
      from public.reviews
      where provider_id = target_provider_id and is_visible = true
    ), 0.00),
    reviews_count = (
      select count(*)
      from public.reviews
      where provider_id = target_provider_id and is_visible = true
    )
  where id = target_provider_id;

  return coalesce(new, old);
end;
$$;

create trigger on_review_changed
  after insert or update or delete on public.reviews
  for each row execute procedure public.recalculate_provider_rating();

-- 3. Helper para verificar rol admin en políticas RLS
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.locations enable row level security;
alter table public.categories enable row level security;
alter table public.providers enable row level security;
alter table public.provider_photos enable row level security;
alter table public.provider_services enable row level security;
alter table public.b2b_quotes enable row level security;
alter table public.reviews enable row level security;
alter table public.saved_providers enable row level security;
alter table public.notifications enable row level security;
alter table public.subscriptions enable row level security;
alter table public.analytics_events enable row level security;

-- PROFILES
create policy "Usuarios ven su propio perfil o admin ve todos"
  on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "Usuarios actualizan su propio perfil"
  on public.profiles for update using (auth.uid() = id or public.is_admin());

-- LOCATIONS & CATEGORIES (Lectura pública, escritura solo admin)
create policy "Lectura pública de ubicaciones activas"
  on public.locations for select using (is_active = true or public.is_admin());
create policy "Admin gestiona ubicaciones"
  on public.locations for all using (public.is_admin());

create policy "Lectura pública de categorías activas"
  on public.categories for select using (is_active = true or public.is_admin());
create policy "Admin gestiona categorías"
  on public.categories for all using (public.is_admin());

-- PROVIDERS
create policy "Catálogo público lee proveedores activos"
  on public.providers for select using (is_active = true or owner_id = auth.uid() or public.is_admin());
create policy "Usuarios autenticados crean su ficha de proveedor"
  on public.providers for insert with check (auth.uid() = owner_id);
create policy "Dueño o admin actualizan proveedor"
  on public.providers for update using (auth.uid() = owner_id or public.is_admin());

-- PROVIDER PHOTOS & SERVICES
create policy "Lectura pública de fotos de proveedor"
  on public.provider_photos for select using (true);
create policy "Dueño gestiona sus fotos"
  on public.provider_photos for all using (
    exists (select 1 from public.providers p where p.id = provider_id and (p.owner_id = auth.uid() or public.is_admin()))
  );

create policy "Lectura pública de servicios activos"
  on public.provider_services for select using (is_active = true or exists (
    select 1 from public.providers p where p.id = provider_id and (p.owner_id = auth.uid() or public.is_admin())
  ));
create policy "Dueño gestiona sus servicios"
  on public.provider_services for all using (
    exists (select 1 from public.providers p where p.id = provider_id and (p.owner_id = auth.uid() or public.is_admin()))
  );

-- B2B QUOTES
create policy "Cualquiera puede enviar cotización B2B"
  on public.b2b_quotes for insert with check (true);
create policy "Proveedor ve sus cotizaciones recibidas y solicitante las suyas"
  on public.b2b_quotes for select using (
    requester_id = auth.uid()
    or exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "Proveedor actualiza estado de sus cotizaciones"
  on public.b2b_quotes for update using (
    exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
    or public.is_admin()
  );

-- REVIEWS
create policy "Lectura pública de reseñas visibles"
  on public.reviews for select using (is_visible = true or author_id = auth.uid() or public.is_admin());
create policy "Usuarios autenticados publican reseñas"
  on public.reviews for insert with check (auth.uid() = author_id);
create policy "Proveedor puede responder reseña o admin moderar"
  on public.reviews for update using (
    exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
    or public.is_admin()
  );

-- SAVED PROVIDERS & NOTIFICATIONS
create policy "Usuario gestiona sus guardados"
  on public.saved_providers for all using (auth.uid() = user_id);

create policy "Usuario lee y marca sus notificaciones"
  on public.notifications for select using (auth.uid() = user_id);
create policy "Usuario actualiza sus notificaciones"
  on public.notifications for update using (auth.uid() = user_id);

-- SUBSCRIPTIONS & ANALYTICS
create policy "Proveedor ve sus suscripciones o admin todas"
  on public.subscriptions for select using (
    exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
    or public.is_admin()
  );

create policy "Registro público de eventos analíticos"
  on public.analytics_events for insert with check (true);
create policy "Proveedor ve sus métricas y admin ve todas"
  on public.analytics_events for select using (
    public.is_admin()
    or exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
  );

-- ============================================================================
-- DATOS SEMILLA INICIALES (Ubicaciones y Categorías de la Cuenca del Ranco)
-- ============================================================================
insert into public.locations (name, slug, zone, sort_order) values
  ('Futrono', 'futrono', 'Cuenca del Ranco', 1),
  ('Lago Ranco', 'lago-ranco', 'Cuenca del Ranco', 2),
  ('Llifén', 'llifen', 'Cuenca del Ranco', 3),
  ('Riñinahue', 'rininahue', 'Cuenca del Ranco', 4),
  ('Bahía Coique', 'bahia-coique', 'Cuenca del Ranco', 5),
  ('Nontuelá', 'nontuela', 'Cuenca del Ranco', 6),
  ('Calcurrupe', 'calcurrupe', 'Cuenca del Ranco', 7),
  ('Ilihue', 'ilihue', 'Cuenca del Ranco', 8);

insert into public.categories (name, slug, description, icon_name, subcategories, sort_order) values
  ('Construcción y Obras', 'construccion-obras', 'Constructoras, carpintería, remodelaciones y obras civiles.', 'Hammer', array['Carpintería', 'Obras menores', 'Techumbres', 'Estructuras metálicas'], 1),
  ('Electricidad y Climatización', 'electricidad-climatizacion', 'Instaladores SEC, tableros trifásicos, paneles solares y aire acondicionado.', 'Zap', array['Instalaciones SEC', 'Energía solar', 'Climatización', 'Respaldo eléctrico'], 2),
  ('Gasfitería y Agua', 'gasfiteria-agua', 'Redes sanitarias, bombas de agua, fosas sépticas y mantención.', 'Droplets', array['Gasfitería general', 'Bombas e hidráulica', 'Fosas y drenajes'], 3),
  ('Turismo, Cabañas y Gastronomía', 'turismo-gastronomia', 'Alojamientos, banquetería, eventos y servicios turísticos del Ranco.', 'Compass', array['Cabañas y lodges', 'Banquetería', 'Tours y navegación'], 4),
  ('Agro, Forestal y Maquinaria', 'agro-forestal', 'Movimiento de tierra, arriendo de maquinaria, leña certificada y cercos.', 'Tractor', array['Movimiento de tierra', 'Arriendo maquinaria', 'Servicios forestales'], 5),
  ('Tecnología, Redes y Seguridad', 'tecnologia-seguridad', 'Cámaras CCTV, enlaces internet rural, soporte TI y desarrollo web.', 'Cpu', array['Cámaras CCTV', 'Internet y redes', 'Soporte técnico'], 6),
  ('Transporte y Logística', 'transporte-logistica', 'Fletes regionales, mudanzas, traslado de carga y grúas.', 'Truck', array['Fletes locales', 'Mudanzas', 'Grúa y rescate'], 7),
  ('Servicios Profesionales B2B', 'servicios-profesionales', 'Contabilidad, prevención de riesgos, topografía y asesoría legal.', 'Briefcase', array['Contabilidad', 'Prevención de riesgos', 'Topografía'], 8);
