/** PostgREST OR filter: free listings, or paid plans active and unexpired. */
export function publicPlanVisibilityFilter(now = new Date()) {
  return `plan_tier.eq.free,and(subscription_status.eq.active,subscription_expires_at.gt.${now.toISOString()})`;
}
