export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Relation = { foreignKeyName: string; columns: string[]; isOneToOne: boolean; referencedRelation: string; referencedColumns: string[] };
type Table<Row, RequiredOnInsert extends keyof Row = never, Relationships extends Relation[] = Relation[]> = {
  Row: Row;
  Insert: Omit<Partial<Row>, RequiredOnInsert> & Pick<Row, RequiredOnInsert>;
  Update: Partial<Row>;
  Relationships: Relationships;
};
type FK<Col extends string, Target extends string, TargetCol extends string = "id", Name extends string = string> = {
  foreignKeyName: Name; columns: [Col]; isOneToOne: false; referencedRelation: Target; referencedColumns: [TargetCol];
};

type Profile = { id: string; full_name: string; email: string; phone_whatsapp: string | null; avatar_url: string | null; role: string; notification_prefs: Json; terms_accepted_at: string | null; privacy_accepted_at: string | null; created_at: string; updated_at: string };
type Location = { id: string; name: string; slug: string; zone: string; sort_order: number; is_active: boolean; created_at: string };
type Category = { id: string; name: string; slug: string; description: string | null; icon_name: string; subcategories: string[]; sort_order: number; is_active: boolean; created_at: string };
type Provider = { id: string; owner_id: string; business_name: string; slug: string; category_id: string; main_location_id: string; coverage_location_ids: string[]; description: string; years_experience: number; phone_whatsapp: string; rut_company: string | null; emits_invoice: boolean; is_verified: boolean; verification_status: string; admin_notes: string | null; plan_tier: string; plan_expires_at: string | null; subscription_status: string; subscription_expires_at: string | null; billing_rut: string | null; billing_business_name: string | null; billing_giro: string | null; billing_address: string | null; avatar_url: string | null; rating_avg: number; reviews_count: number; profile_completion: number; is_active: boolean; created_at: string; updated_at: string };
type ProviderPhoto = { id: string; provider_id: string; storage_path: string; caption: string | null; is_cover: boolean; sort_order: number; created_at: string };
type ProviderService = { id: string; provider_id: string; title: string; description: string | null; pricing_type: string; reference_price: number | null; is_active: boolean; sort_order: number; created_at: string };
type B2BQuote = { id: string; provider_id: string; requester_id: string | null; client_type: string; company_or_name: string; requester_email: string; requester_phone: string; location_id: string | null; urgency: string; requires_invoice: boolean; details: string; status: string; created_at: string; updated_at: string };
type Review = { id: string; provider_id: string; author_id: string; is_b2b_company: boolean; service_hired: string | null; rating_overall: number; rating_quality: number; rating_punctuality: number; rating_communication: number; rating_value: number; comment: string; provider_reply: string | null; is_visible: boolean; created_at: string };
type SavedProvider = { user_id: string; provider_id: string; created_at: string };
type Notification = { id: string; user_id: string; type: string; title: string; body: string; link_url: string | null; is_read: boolean; created_at: string };
type Subscription = { id: string; provider_id: string; plan_tier: string; amount_clp: number; payment_provider: string; external_tx_id: string | null; billing_rut: string | null; billing_name: string | null; status: string; starts_at: string | null; ends_at: string | null; created_at: string };
type SubscriptionPlan = { id: string; code: string; segment: "all" | "oficios" | "empresas"; name: string; price_clp: number; billing_period_label: string; duration_days: number; tagline: string; features: Json; badge_text: string | null; is_featured: boolean; is_active: boolean; sort_order: number; updated_at: string };
type AnalyticsEvent = { id: string; provider_id: string | null; event_type: string; created_at: string };
type AdminAuditLog = { id: string; actor_id: string | null; action: string; entity_type: string; entity_id: string | null; details: Json; created_at: string };

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, "id" | "email">;
      locations: Table<Location, "name" | "slug">;
      categories: Table<Category, "name" | "slug">;
      providers: Table<Provider, "owner_id" | "business_name" | "slug" | "category_id" | "main_location_id" | "phone_whatsapp", [FK<"owner_id", "profiles", "id", "providers_owner_id_fkey">, FK<"category_id", "categories", "id", "providers_category_id_fkey">, FK<"main_location_id", "locations", "id", "providers_main_location_id_fkey">]>;
      provider_photos: Table<ProviderPhoto, "provider_id" | "storage_path", [FK<"provider_id", "providers", "id", "provider_photos_provider_id_fkey">]>;
      provider_services: Table<ProviderService, "provider_id" | "title", [FK<"provider_id", "providers", "id", "provider_services_provider_id_fkey">]>;
      b2b_quotes: Table<B2BQuote, "provider_id" | "company_or_name" | "requester_email" | "requester_phone" | "details", [FK<"provider_id", "providers", "id", "b2b_quotes_provider_id_fkey">, FK<"requester_id", "profiles", "id", "b2b_quotes_requester_id_fkey">, FK<"location_id", "locations", "id", "b2b_quotes_location_id_fkey">]>;
      reviews: Table<Review, "provider_id" | "author_id" | "rating_overall" | "rating_quality" | "rating_punctuality" | "rating_communication" | "rating_value" | "comment", [FK<"provider_id", "providers", "id", "reviews_provider_id_fkey">, FK<"author_id", "profiles", "id", "reviews_author_id_fkey">]>;
      saved_providers: Table<SavedProvider, "user_id" | "provider_id", [FK<"user_id", "profiles", "id", "saved_providers_user_id_fkey">, FK<"provider_id", "providers", "id", "saved_providers_provider_id_fkey">]>;
      notifications: Table<Notification, "user_id" | "title" | "body", [FK<"user_id", "profiles", "id", "notifications_user_id_fkey">]>;
      subscriptions: Table<Subscription, "provider_id" | "plan_tier" | "amount_clp" | "payment_provider", [FK<"provider_id", "providers", "id", "subscriptions_provider_id_fkey">]>;
      subscription_payments: Table<{ id: string; provider_id: string; user_id: string; mp_payment_id: string | null; preference_id: string | null; plan_type: string; amount_clp: number; duration_days: number; status: string; billing_rut: string | null; billing_business_name: string | null; billing_giro: string | null; billing_address: string | null; created_at: string; paid_at: string | null }, "provider_id" | "user_id" | "plan_type" | "amount_clp" | "status">;
      subscription_plans: Table<SubscriptionPlan, "code" | "name">;
      analytics_events: Table<AnalyticsEvent, "event_type", [FK<"provider_id", "providers", "id", "analytics_events_provider_id_fkey">]>;
      admin_audit_logs: Table<AdminAuditLog, "action" | "entity_type">;
    };
    Views: Record<string, never>;
    Functions: {
      activate_marketplace_payment: { Args: { p_payment_id: string; p_provider_id: string; p_user_id: string; p_plan_type: string; p_amount_clp: number; p_preference_id: string | null; p_paid_at: string; p_billing_rut: string | null; p_billing_business_name: string | null; p_billing_giro: string | null; p_billing_address: string | null }; Returns: boolean };
      approve_launch_activation: { Args: { p_request_id: string }; Returns: boolean };
      admin_update_subscription_plan: { Args: { p_plan_id: string; p_name: string; p_price_clp: number; p_billing_period_label: string; p_duration_days: number; p_tagline: string; p_features: Json; p_badge_text: string; p_is_featured: boolean; p_is_active: boolean; p_sort_order: number }; Returns: boolean };
      admin_save_subscription_plan: { Args: { p_plan_id: string | null; p_code: string; p_segment: "all" | "oficios" | "empresas"; p_name: string; p_price_clp: number; p_billing_period_label: string; p_duration_days: number; p_tagline: string; p_features: Json; p_badge_text: string; p_is_featured: boolean; p_is_active: boolean; p_sort_order: number }; Returns: string };
      admin_moderate_provider: { Args: { p_provider_id: string; p_decision: string; p_admin_notes: string }; Returns: boolean };
      admin_moderate_review: { Args: { p_review_id: string; p_visible: boolean }; Returns: boolean };
      admin_update_provider_membership: { Args: { p_provider_id: string; p_plan_tier: string; p_expires_on: string | null }; Returns: boolean };
      admin_approve_launch_activation: { Args: { p_request_id: string }; Returns: boolean };
      admin_save_location: { Args: { p_id: string | null; p_name: string; p_slug: string; p_zone: string; p_sort_order: number; p_is_active: boolean }; Returns: string };
      admin_save_category: { Args: { p_id: string | null; p_name: string; p_slug: string; p_description: string; p_icon_name: string; p_subcategories: string[]; p_sort_order: number; p_is_active: boolean }; Returns: string };
      admin_business_metrics: { Args: { p_days?: number; p_exclude_qa?: boolean }; Returns: Json };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      mark_profile_as_provider: { Args: Record<PropertyKey, never>; Returns: undefined };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
