import { NextResponse } from "next/server";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { getPlansResponse } from "@/lib/vercelPlans";
import { withRouteLogging } from "@/lib/requestLogging";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ productId: string }> };

/**
 * GET /v1/products/{productId}/plans
 * Returns billing plans for a product.
 * Vercel calls this as: list-billing-plans-for-product
 */
const routeLabel = "v1/products/[productId]/plans";

export const GET = withRouteLogging<RouteContext>(routeLabel, async (request, context) => {
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  return NextResponse.json(getPlansResponse(), { status: 200 });
});


