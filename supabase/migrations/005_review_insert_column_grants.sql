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
