import { NextResponse } from "next/server";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { getPlansResponse } from "@/lib/vercelPlans";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ installationId: string }> };

/**
 * GET /v1/installations/{installationId}/plans
 * Returns billing plans for an installation.
 * https://vercel.com/docs/integrations/create-integration/marketplace-api/reference
 */
export async function GET(request: Request, context: RouteContext) {
    const maybeAuth = requireVercelAuth(request);
    if (maybeAuth) return maybeAuth;

    const { installationId } = await context.params;
    console.log("[test-integration] GET /plans", { installationId });

    return NextResponse.json(getPlansResponse(), { status: 200 });
}



