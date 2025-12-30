export type VercelBillingPlan = {
  id: string;
  type: "subscription";
  name: string;
  description?: string;
  scope: "resource";
  paymentMethodRequired: boolean;
  cost: string;
  details?: Array<{ label: string; value?: string }>;
  highlightedDetails?: Array<{ label: string; value?: string }>;
  effectiveDate?: string;
};

// Minimal demo plan used by the Marketplace API "plans" endpoints and the
// provisioning response shape.
export const FREE_PLAN: VercelBillingPlan = {
  id: "morph_free",
  type: "subscription",
  name: "Free",
  description: "Free plan for testing the Vercel Marketplace integration flow.",
  scope: "resource",
  paymentMethodRequired: false,
  cost: "Free",
  details: [{ label: "Basic provisioning" }],
  highlightedDetails: [{ label: "Price", value: "Free" }],
  effectiveDate: "2024-01-01T00:00:00Z",
};

export function getPlansResponse() {
  return { plans: [FREE_PLAN] };
}
