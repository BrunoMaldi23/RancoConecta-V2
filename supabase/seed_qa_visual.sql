-- Seed QA visual de RancoConecta. Solo usa cuentas qa-seed-*@example.invalid.
-- Ejecutar en Supabase SQL Editor. Repetible: renueva proveedores y galerías;
-- las reseñas mantienen autores estables para evitar duplicados.
begin;

with category_rows as (
  select c.*, row_number() over (order by c.sort_order, c.name) as category_number
  from public.categories c
  where c.is_active = true
),
location_rows as (
  select l.*, row_number() over (order by l.sort_order, l.name) as location_number,
         count(*) over () as total_locations
  from public.locations l
  where l.is_active = true
),
seed_names(category_slug, seed_number, business_name) as (
  values
    ('construccion-obras',1,'Constructora Ranco Sur'),('construccion-obras',2,'Obras y Maderas Futrono'),('construccion-obras',3,'Maestranza de Llifén'),('construccion-obras',4,'Construcciones Calcurrupe'),('construccion-obras',5,'Terminaciones Lago Ranco'),
    ('electricidad-climatizacion',1,'Electricidad Futrono Pro'),('electricidad-climatizacion',2,'Voltaje Sur Servicios'),('electricidad-climatizacion',3,'Clima Ranco Instalaciones'),('electricidad-climatizacion',4,'Energía y Redes del Lago'),('electricidad-climatizacion',5,'Mantención Eléctrica Llifén'),
    ('gasfiteria-agua',1,'Agua Clara Ranco'),('gasfiteria-agua',2,'Gasfitería Futrono'),('gasfiteria-agua',3,'Servicios Sanitarios del Lago'),('gasfiteria-agua',4,'Soluciones de Agua Llifén'),('gasfiteria-agua',5,'Termas y Cañerías Ranco'),
    ('turismo-gastronomia',1,'Cabañas Mirador de Llifén'),('turismo-gastronomia',2,'Sabores del Lago Ranco'),('turismo-gastronomia',3,'Refugio Calcurrupe'),('turismo-gastronomia',4,'Hostería Bahía Coique'),('turismo-gastronomia',5,'Aventura Cuenca Sur'),
    ('agro-forestal',1,'Agroservicios Futrono'),('agro-forestal',2,'Vivero Raíces del Ranco'),('agro-forestal',3,'Maquinaria Rural Llifén'),('agro-forestal',4,'Bosques y Praderas Sur'),('agro-forestal',5,'Campo Vivo Lago Ranco'),
    ('tecnologia-seguridad',1,'Redes Ranco Conectado'),('tecnologia-seguridad',2,'Soporte Digital Futrono'),('tecnologia-seguridad',3,'Seguridad Lago Ranco'),('tecnologia-seguridad',4,'Tecnología Sur Austral'),('tecnologia-seguridad',5,'Cámaras y Redes Llifén'),
    ('transporte-logistica',1,'Transportes Cuenca Sur'),('transporte-logistica',2,'Fletes Futrono'),('transporte-logistica',3,'Logística Lago Ranco'),('transporte-logistica',4,'Traslados Bahía Coique'),('transporte-logistica',5,'Carga y Ruta Llifén'),
    ('servicios-profesionales',1,'Consultora Ranco B2B'),('servicios-profesionales',2,'Contabilidad Futrono'),('servicios-profesionales',3,'Gestión Empresarial del Lago'),('servicios-profesionales',4,'Asesorías Cuenca Sur'),('servicios-profesionales',5,'Prevención y Gestión Llifén')
),
seed_rows as (
  select
    u.id as owner_id,
    c.id as category_id,
    c.slug as category_slug,
    c.category_number,
    n.seed_number,
    l.id as main_location_id,
    l.slug as location_slug,
    sn.business_name,
    case c.slug
      when 'construccion-obras' then 'Construcción, ampliaciones y terminaciones con coordinación en terreno para hogares, cabañas y empresas de la cuenca.'
      when 'electricidad-climatizacion' then 'Instalaciones eléctricas, climatización y mantenciones con atención planificada en la zona del Lago Ranco.'
      when 'gasfiteria-agua' then 'Detección de filtraciones, instalaciones sanitarias y soluciones de agua para viviendas y negocios locales.'
      when 'turismo-gastronomia' then 'Una propuesta local para descansar, descubrir sabores y disfrutar los paisajes de la cuenca del Lago Ranco.'
      when 'agro-forestal' then 'Apoyo a predios, cultivos y bosques con servicios y maquinaria adaptados a las necesidades rurales de la zona.'
      when 'tecnologia-seguridad' then 'Instalación y soporte de redes, conectividad y sistemas de seguridad para hogares y empresas.'
      when 'transporte-logistica' then 'Traslados, fletes y coordinación de carga entre localidades y sectores de la cuenca.'
      else 'Asesoría profesional para ordenar procesos, cumplir obligaciones y acompañar el crecimiento de empresas locales.'
    end as description,
    (n.seed_number < 5) as approved
  from category_rows c
  cross join generate_series(1,5) as n(seed_number)
  join seed_names sn on sn.category_slug = c.slug and sn.seed_number = n.seed_number
  join location_rows l on l.location_number = ((c.category_number * 3 + n.seed_number - 2) % l.total_locations) + 1
  join auth.users u on lower(u.email) = lower('qa-seed-' || c.slug || '-' || n.seed_number || '@example.invalid')
)
insert into public.providers (
  owner_id,business_name,slug,category_id,main_location_id,coverage_location_ids,
  description,years_experience,phone_whatsapp,emits_invoice,is_verified,
  verification_status,admin_notes,plan_tier,is_active,profile_completion
)
select
  s.owner_id,s.business_name,
  'qa-seed-' || s.category_slug || '-' || s.location_slug || '-' || s.seed_number,
  s.category_id,s.main_location_id,
  array(select l.id from location_rows l where l.id <> s.main_location_id order by l.location_number limit 3),
  s.description,s.seed_number + 2,
  '+569' || lpad((90000000 + s.category_number * 100 + s.seed_number)::text,8,'0'),
  (s.seed_number % 2 = 0),s.approved,
  case when s.approved then 'approved' else 'pending' end,
  '[QA-SEED] · ficha sintética para evaluación visual','free',s.approved,100
from seed_rows s
on conflict (owner_id) do update set
  business_name=excluded.business_name, slug=excluded.slug, category_id=excluded.category_id,
  main_location_id=excluded.main_location_id, coverage_location_ids=excluded.coverage_location_ids,
  description=excluded.description, years_experience=excluded.years_experience,
  phone_whatsapp=excluded.phone_whatsapp, emits_invoice=excluded.emits_invoice,
  is_verified=excluded.is_verified, verification_status=excluded.verification_status,
  admin_notes=excluded.admin_notes, plan_tier='free', is_active=excluded.is_active,
  profile_completion=100, updated_at=now();

delete from public.provider_photos pp
using public.providers p
join auth.users u on u.id = p.owner_id
where pp.provider_id = p.id
  and lower(u.email) like 'qa-seed-%@example.invalid';

with photo_seeds(category_slug, photo_order, photo_id, caption) as (
  values
    ('construccion-obras',0,'1504307651254-35680f356dfd','Obras y terminaciones'),('construccion-obras',1,'1500382017468-9049fed747ef','Trabajo en terreno'),('construccion-obras',2,'1501785888041-af3ef285b470','Paisajes de la cuenca'),
    ('electricidad-climatizacion',0,'1621905251918-48416bd8575a','Instalaciones y climatización'),('electricidad-climatizacion',1,'1504307651254-35680f356dfd','Trabajo técnico'),('electricidad-climatizacion',2,'1500530855697-b586d89ba3ee','Atención en la cuenca'),
    ('gasfiteria-agua',0,'1607472586893-edb57bdc0e39','Soluciones de agua'),('gasfiteria-agua',1,'1621905251918-48416bd8575a','Mantención en terreno'),('gasfiteria-agua',2,'1501785888041-af3ef285b470','Servicios locales'),
    ('turismo-gastronomia',0,'1510798831971-661eb04b3739','Alojamiento en la cuenca'),('turismo-gastronomia',1,'1500530855697-b586d89ba3ee','Paisaje del Ranco'),('turismo-gastronomia',2,'1470770841072-f978cf4d019e','Experiencias locales'),
    ('agro-forestal',0,'1500382017468-9049fed747ef','Campo y producción'),('agro-forestal',1,'1500530855697-b586d89ba3ee','Trabajo rural'),('agro-forestal',2,'1470770841072-f978cf4d019e','Paisajes de la zona'),
    ('tecnologia-seguridad',0,'1518770660439-4636190af475','Tecnología y conectividad'),('tecnologia-seguridad',1,'1454165804606-c3d57bc86b40','Soporte a empresas'),('tecnologia-seguridad',2,'1500530855697-b586d89ba3ee','Atención en terreno'),
    ('transporte-logistica',0,'1519003722824-194d4455a60c','Transporte y logística'),('transporte-logistica',1,'1500382017468-9049fed747ef','Rutas de la cuenca'),('transporte-logistica',2,'1501785888041-af3ef285b470','Cobertura local'),
    ('servicios-profesionales',0,'1454165804606-c3d57bc86b40','Asesoría y gestión'),('servicios-profesionales',1,'1518770660439-4636190af475','Herramientas de trabajo'),('servicios-profesionales',2,'1500530855697-b586d89ba3ee','Trabajo con empresas')
)
insert into public.provider_photos(provider_id,storage_path,caption,is_cover,sort_order)
select p.id,
  'https://images.unsplash.com/photo-' || ps.photo_id || '?auto=format&fit=crop&w=' ||
  case when ps.photo_order = 0 then '1400' else '1000' end || '&q=82',
  ps.caption, ps.photo_order = 0, ps.photo_order
from public.providers p
join public.categories c on c.id = p.category_id
join auth.users u on u.id = p.owner_id
join photo_seeds ps on ps.category_slug = c.slug
where lower(u.email) like 'qa-seed-%@example.invalid';

with qa_users as (
  select u.id, row_number() over (order by u.id::text) as user_number
  from auth.users u
  where lower(u.email) like 'qa-seed-%@example.invalid'
),
qa_providers as (
  select p.id as provider_id, p.owner_id,
    row_number() over (order by p.slug) - 1 as ordinal
  from public.providers p
  join auth.users u on u.id = p.owner_id
  where lower(u.email) like 'qa-seed-%@example.invalid'
),
desired_reviews as (
  select p.provider_id,p.owner_id,p.ordinal,
    1 + (p.ordinal % 4) as review_count,
    reviewers.id as author_id,
    row_number() over (partition by p.provider_id order by md5(p.provider_id::text || reviewers.id::text)) as review_number
  from qa_providers p
  cross join lateral (
    select q.id from qa_users q
    where q.id <> p.owner_id
    order by md5(p.provider_id::text || q.id::text)
    limit 1 + (p.ordinal % 4)
  ) reviewers
),
review_rows as (
  select d.*,
    case
      when review_count = 1 then 5
      when review_count = 2 then case when review_number = 1 then 5 else 4 end
      when review_count = 3 then case when review_number = 1 then 5 else 4 end
      when ordinal % 2 = 0 then case when review_number <= 2 then 5 else 4 end
      else case when review_number = 1 then 5 else 4 end
    end as rating
  from desired_reviews d
)
insert into public.reviews(
  provider_id,author_id,is_b2b_company,service_hired,rating_overall,
  rating_quality,rating_punctuality,rating_communication,rating_value,comment,is_visible,created_at
)
select
  r.provider_id,r.author_id,(r.ordinal + r.review_number) % 2 = 0,
  (array['Instalación y mantención','Alojamiento y atención','Asesoría local','Trabajo en terreno'])[((r.ordinal + r.review_number - 1) % 4) + 1],
  r.rating,least(5,r.rating + (r.review_number % 2)),r.rating,
  least(5,r.rating + ((r.ordinal + r.review_number) % 2)),
  greatest(1,r.rating - (r.review_number % 2)),
  (array[
    'Coordinamos el trabajo con claridad y se cumplió lo acordado. Buena disposición para resolver los detalles.',
    'Nos atendieron a tiempo y explicaron las alternativas antes de comenzar. Volveríamos a contactarlos.',
    'Servicio amable y ordenado. La coordinación en nuestra localidad fue sencilla.',
    'Quedamos conformes con el resultado y la comunicación durante todo el proceso.'
  ])[((r.ordinal + r.review_number - 1) % 4) + 1],
  true, now() - make_interval(days => (r.ordinal * 2 + r.review_number + 3)::int)
from review_rows r
where not exists (
  select 1 from public.reviews existing
  where existing.provider_id = r.provider_id and existing.author_id = r.author_id
);

commit;

select
  count(distinct p.id) as qa_providers,
  count(distinct pp.id) as qa_photos,
  count(distinct rev.id) as qa_reviews,
  count(distinct p.id) filter (where p.is_active and p.verification_status = 'approved') as approved_visible
from public.providers p
join auth.users u on u.id = p.owner_id and lower(u.email) like 'qa-seed-%@example.invalid'
left join public.provider_photos pp on pp.provider_id = p.id
left join public.reviews rev on rev.provider_id = p.id and rev.is_visible = true;
