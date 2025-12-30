import { NextResponse } from "next/server";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { getPlansResponse } from "@/lib/vercelPlans";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ productId: string }> };

/**
 * GET /v1/products/{productId}/plans
 * Returns billing plans for a product.
 * Vercel calls this as: list-billing-plans-for-product
 */
export async function GET(request: Request, context: RouteContext) {
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  const { productId } = await context.params;
  console.log("[test-integration] GET /products/:productId/plans", { productId });

  return NextResponse.json(getPlansResponse(), { status: 200 });
}


