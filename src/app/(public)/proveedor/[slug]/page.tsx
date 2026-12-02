import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BadgeCheck, BriefcaseBusiness, Building2, Check, FileText, MapPin, MessageCircle, Star } from "lucide-react";
import { PhotoGallery } from "@/components/providers/PhotoGallery";
import { ProfileActions } from "@/components/providers/ProviderModals";
import { ShareProviderButton } from "@/components/providers/ShareProviderButton";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";
import { getSiteOrigin } from "@/lib/site-origin";

type Location = Database["public"]["Tables"]["locations"]["Row"];
type Photo = Database["public"]["Tables"]["provider_photos"]["Row"];
type Service = Database["public"]["Tables"]["provider_services"]["Row"];
type Review = Database["public"]["Tables"]["reviews"]["Row"];

export async function generateMetadata({ params }: PageProps<"/proveedor/[slug]">) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: provider } = await supabase.from("providers").select("business_name, description").eq("slug", slug).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()).maybeSingle();
  if (!provider) return { title: "Proveedor no encontrado | RancoConecta" };
  const title = `${provider.business_name} | RancoConecta`;
  const description = provider.description.slice(0, 160);
  const url = `${getSiteOrigin()}/proveedor/${slug}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website" }, twitter: { card: "summary", title, description } };
}

const currency = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

async function ProfileContent({ slug }: { slug: string }) {
  await connection();
  const supabase = await createClient();
  const { data: provider } = await supabase.from("providers").select("*").eq("slug", slug).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()).maybeSingle();
  if (!provider) notFound();
  const [{ data: category }, { data: location }, photoResult, serviceResult, reviewResult, ratingResult, locationResult, userResult] = await Promise.all([
    supabase.from("categories").select("*").eq("id", provider.category_id).maybeSingle(),
    supabase.from("locations").select("*").eq("id", provider.main_location_id).maybeSingle(),
    supabase.from("provider_photos").select("*").eq("provider_id", provider.id).order("sort_order"),
    supabase.from("provider_services").select("*").eq("provider_id", provider.id).eq("is_active", true).order("sort_order"),
    supabase.from("reviews").select("*").eq("provider_id", provider.id).eq("is_visible", true).order("created_at", { ascending: false }).limit(8),
    supabase.from("reviews").select("rating_quality, rating_punctuality, rating_communication, rating_value").eq("provider_id", provider.id).eq("is_visible", true),
    provider.coverage_location_ids.length ? supabase.from("locations").select("*").eq("is_active", true).in("id", provider.coverage_location_ids).order("sort_order") : Promise.resolve({ data: [] as Location[] }),
    supabase.auth.getUser(),
  ]);
  const photos = (photoResult.data ?? []) as Photo[];
  const services = (serviceResult.data ?? []) as Service[];
  const reviews = (reviewResult.data ?? []) as Review[];
  const ratings = ratingResult.data ?? [];
  const locations = (locationResult.data ?? []) as Location[];
  const gallery = photos.map((photo) => ({
    url: /^https?:\/\//i.test(photo.storage_path) ? photo.storage_path : supabase.storage.from("portfolio").getPublicUrl(photo.storage_path).data.publicUrl,
    caption: photo.caption,
  }));
  await supabase.from("analytics_events").insert({ provider_id: provider.id, event_type: "profile_view" });
  const ratingLabels = [["Calidad", "rating_quality"], ["Puntualidad", "rating_punctuality"], ["Comunicación", "rating_communication"], ["Precio y calidad", "rating_value"]] as const;

  return <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-8 md:py-8 xl:px-10">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "LocalBusiness", name: provider.business_name, description: provider.description, url: `${getSiteOrigin()}/proveedor/${provider.slug}`, telephone: provider.phone_whatsapp, address: { "@type": "PostalAddress", addressLocality: location?.name ?? "Cuenca del Lago Ranco", addressCountry: "CL" }, areaServed: locations.map((area) => ({ "@type": "AdministrativeArea", name: area.name })), aggregateRating: provider.reviews_count ? { "@type": "AggregateRating", ratingValue: provider.rating_avg, reviewCount: provider.reviews_count } : undefined }).replace(/</g, "\\u003c") }} />
    <nav aria-label="Migas de pan" className="mb-5 flex items-center gap-2 text-sm text-[#475569]"><Link href="/" className="hover:text-[#15803D]">Explorar</Link><span aria-hidden="true">/</span><span>{category?.name ?? "Proveedor"}</span></nav>
    <PhotoGallery images={gallery} businessName={provider.business_name} />
    <div className="grid grid-cols-1 items-start gap-8 pt-7 lg:grid-cols-12 lg:gap-10">
      <section className="min-w-0 lg:col-span-8">
        <div className="flex flex-wrap items-center gap-2">{provider.is_verified && <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#14532D]"><BadgeCheck size={15} />Verificado</span>}{provider.emits_invoice && <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] px-3 py-1 text-xs font-medium text-[#475569]"><FileText size={14} />Emite factura</span>}<span className="rounded-full border border-[#E2E8F0] px-3 py-1 text-xs text-[#475569]">{category?.name ?? "Servicio local"}</span><ShareProviderButton title={provider.business_name} /></div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#0F172A] md:text-[36px]">{provider.business_name}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#475569]"><span className="inline-flex items-center gap-1.5"><MapPin size={16} />{location?.name ?? "Cuenca del Ranco"}</span><span className="inline-flex items-center gap-1.5"><Star size={16} fill="#D97706" stroke="#D97706" /><strong className="text-[#0F172A]">{provider.rating_avg.toFixed(2)}</strong> · {provider.reviews_count} reseñas</span><span>{provider.years_experience} {provider.years_experience === 1 ? "año" : "años"} de experiencia</span></div>
        <div className="mt-7 border-t border-[#E2E8F0] pt-6"><h2 className="text-lg font-semibold text-[#0F172A]">Acerca de este negocio</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#475569]">{provider.description}</p></div>
        <section className="mt-8 border-t border-[#E2E8F0] pt-6"><h2 className="text-lg font-semibold text-[#0F172A]">Zonas de cobertura</h2><div className="mt-3 flex flex-wrap gap-2">{(locations.length ? locations : location ? [location] : []).map((area) => <span key={area.id} className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] px-3 py-1.5 text-sm text-[#475569]"><MapPin size={14} />{area.name}</span>)}</div></section>
        <section className="mt-8 border-t border-[#E2E8F0] pt-6"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold text-[#0F172A]">Servicios y tarifas</h2><span className="text-sm text-[#475569]">{services.length} servicios</span></div>{services.length ? <ul className="mt-4 divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0]">{services.map((service) => <li key={service.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><h3 className="font-semibold text-[#0F172A]">{service.title}</h3>{service.description && <p className="mt-1 text-sm leading-5 text-[#475569]">{service.description}</p>}</div><span className="shrink-0 text-sm font-semibold text-[#0F172A]">{service.pricing_type === "from_price" && service.reference_price ? `Desde ${currency.format(service.reference_price)}` : service.pricing_type === "monthly_plan" && service.reference_price ? `${currency.format(service.reference_price)} mensual` : "Cotización en terreno"}</span></li>)}</ul> : <p className="mt-3 text-sm text-[#475569]">Consulta directamente para conocer los servicios y sus tarifas.</p>}</section>
        <section className="mt-8 border-t border-[#E2E8F0] pt-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-[#0F172A]">Reseñas</h2><p className="mt-1 text-sm text-[#475569]">Opiniones recientes de clientes y empresas</p></div><div className="flex items-center gap-2"><Star size={20} fill="#D97706" stroke="#D97706" /><span className="text-2xl font-semibold text-[#0F172A]">{provider.rating_avg.toFixed(2)}</span></div></div>
          <div className="mt-5 grid gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2">{ratingLabels.map(([label, key]) => { const average = ratings.length ? ratings.reduce((sum, review) => sum + review[key], 0) / ratings.length : 0; return <div key={key} className="flex items-center justify-between gap-3 text-sm"><span className="text-[#475569]">{label}</span><span className="inline-flex items-center gap-1 font-semibold text-[#0F172A]"><Star size={14} fill="#D97706" stroke="#D97706" />{average.toFixed(1)}</span></div>; })}</div>
          {reviews.length ? <div className="mt-4 space-y-3">{reviews.map((review) => <article key={review.id} className="rounded-xl border border-[#E2E8F0] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-[#0F172A]">{review.is_b2b_company ? "Cliente empresa" : "Cliente de RancoConecta"}</h3>{review.service_hired && <p className="mt-0.5 text-xs text-[#475569]">{review.service_hired}</p>}</div><time className="text-xs text-[#475569]" dateTime={review.created_at}>{new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(review.created_at))}</time></div><div className="mt-2 flex gap-0.5" aria-label={`${review.rating_overall} de 5 estrellas`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill={index < review.rating_overall ? "#D97706" : "none"} stroke={index < review.rating_overall ? "#D97706" : "#CBD5E1"} />)}</div><p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#475569]">{review.comment}</p>{review.provider_reply && <div className="mt-3 border-l-2 border-[#15803D] pl-3"><p className="text-xs font-semibold text-[#0F172A]">Respuesta del proveedor</p><p className="mt-1 text-sm leading-5 text-[#475569]">{review.provider_reply}</p></div>}</article>)}</div> : <p className="mt-5 rounded-xl bg-[#F8FAFC] p-5 text-sm text-[#475569]">Este proveedor todavía no tiene reseñas.</p>}
        </section>
      </section>
      <aside className="lg:sticky lg:top-28 lg:col-span-4"><div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_28px_rgba(15,23,42,0.05)] md:p-6"><div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#F8FAFC] text-[#475569]"><BriefcaseBusiness size={19} /></span><div><h2 className="font-semibold text-[#0F172A]">Contacta a {provider.business_name}</h2><p className="mt-1 text-sm leading-5 text-[#475569]">Cuéntale lo que necesitas y coordina directamente.</p></div></div><div className="mt-5"><ProfileActions providerId={provider.id} locations={locations} authenticated={Boolean(userResult.data.user)} returnPath={`/proveedor/${provider.slug}`} /></div><a target="_blank" rel="noopener noreferrer" href={`/api/providers/${provider.id}/whatsapp`} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-5 py-3 font-semibold text-[#14532D] hover:bg-[#DCFCE7]"><MessageCircle size={18} />Escribir por WhatsApp</a><p className="mt-3 text-center text-xs leading-5 text-[#475569]">Tus datos se usarán para responder a esta solicitud.</p><div className="mt-5 border-t border-[#E2E8F0] pt-4"><p className="flex items-center gap-2 text-sm text-[#475569]"><Building2 size={16} />{provider.emits_invoice ? "Puede emitir factura" : "Consulta disponibilidad"}</p>{provider.is_verified && <p className="mt-2 flex items-center gap-2 text-sm text-[#14532D]"><Check size={16} />Identidad verificada</p>}</div></div></aside>
    </div>
  </main>;
}

export default function ProviderProfilePage(props: PageProps<"/proveedor/[slug]">) {
  return <Suspense fallback={<main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 md:px-8"><div className="aspect-[2.2] animate-pulse rounded-xl bg-[#F8FAFC]" /><div className="mt-6 h-12 w-2/3 animate-pulse rounded bg-[#F8FAFC]" /></main>}><ProfileRoute params={props.params} /></Suspense>;
}

async function ProfileRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProfileContent slug={slug} />;
}
