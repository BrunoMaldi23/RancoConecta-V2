/** PostgREST OR filter: free listings, or paid plans active and unexpired. */
export function publicPlanVisibilityFilter(now = new Date()) {
  return `plan_tier.eq.free,and(subscription_status.eq.active,subscription_expires_at.gt.${now.toISOString()})`;
}

type ProviderVisibilityRecord = {
  is_active: boolean;
  verification_status: string;
  plan_tier: string;
  subscription_status: string;
  subscription_expires_at: string | null;
};

export function isPublicProvider(provider: ProviderVisibilityRecord, now = new Date()) {
  return provider.is_active
    && provider.verification_status === "approved"
    && (provider.plan_tier === "free"
      || (provider.subscription_status === "active"
        && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > now)));
}
