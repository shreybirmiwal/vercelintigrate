import { NextResponse } from "next/server";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { getPlansResponse } from "@/lib/vercelPlans";
import { withRouteLogging } from "@/lib/requestLogging";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ installationId: string }> };

/**
 * GET /v1/installations/{installationId}/plans
 * Returns billing plans for an installation.
 * https://vercel.com/docs/integrations/create-integration/marketplace-api/reference
 */
const routeLabel = "v1/installations/[installationId]/plans";

export const GET = withRouteLogging<RouteContext>(routeLabel, async (request, _context) => {
  void _context;
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  return NextResponse.json(getPlansResponse(), { status: 200 });
});



