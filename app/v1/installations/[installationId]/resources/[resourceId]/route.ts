import { NextResponse } from "next/server";
import { integrationStore } from "@/lib/integrationStore";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { withRouteLogging } from "@/lib/requestLogging";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ installationId: string; resourceId: string }> };

/**
 * GET /v1/installations/{installationId}/resources/{resourceId}
 * Vercel may call this after provisioning to fetch resource details.
 */
const routeLabel = "v1/installations/[installationId]/resources/[resourceId]";

export const GET = withRouteLogging<RouteContext>(routeLabel, async (request, context) => {
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  const { installationId, resourceId } = await context.params;
  const resource = integrationStore.getResource(installationId, resourceId);
  if (!resource) {
    return NextResponse.json({ error: "Resource not found" }, { status: 404 });
  }

  // Return the raw payload we stored on provisioning (best-effort).
  // In a real integration, you'd likely return a normalized schema here.
  return NextResponse.json(resource.raw, { status: 200 });
});


