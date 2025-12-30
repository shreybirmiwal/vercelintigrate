import { NextResponse } from "next/server";
import { integrationStore } from "@/lib/integrationStore";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { FREE_PLAN } from "@/lib/vercelPlans";
import { withRouteLogging } from "@/lib/requestLogging";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ installationId: string }> };

function extractString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

const routeLabel = "v1/installations/[installationId]/resources";

export const POST = withRouteLogging<RouteContext>(
  routeLabel,
  async (request: Request, context: RouteContext) => {
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  const { installationId } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;

  // Vercel can include different fields depending on the flow (Dashboard vs Deploy Button).
  const resourceId =
    extractString(b.resourceId) ||
    extractString(b.resource_id) ||
    extractString(b.id) ||
    `res_${Math.random().toString(16).slice(2)}`;

  const name =
    extractString(b.name) ||
    (typeof b.resource === "object" && b.resource
      ? extractString((b.resource as Record<string, unknown>).name)
      : null) ||
    `Resource ${resourceId.slice(-6)}`;

  const projectId =
    extractString(b.projectId) ||
    extractString(b.project_id) ||
    (typeof b.project === "object" && b.project
      ? extractString((b.project as Record<string, unknown>).id)
      : null) ||
    null;

  const productId = extractString(b.productId) || extractString(b.product_id) || null;

  const record = integrationStore.upsertResource(installationId, resourceId, {
    name,
    projectId,
    productId,
    raw: body,
  });

  integrationStore.addEvent({
    type: "resource.provisioned",
    installationId,
    resourceId: record.resourceId,
    message: `Resource provisioned: ${record.name ?? record.resourceId}`,
    data: { projectId, productId },
  });

  const metadata = (b.metadata ?? null) as unknown;

  // Return a Vercel-shaped provisioning response.
  // (Vercel may validate billingPlan + secrets in Marketplace flows.)
  return NextResponse.json(
    {
      id: record.resourceId,
      ...(productId ? { productId } : {}),
      billingPlan: FREE_PLAN,
      name: record.name,
      status: "ready",
      ...(metadata && typeof metadata === "object" ? { metadata } : {}),
      secrets: [],
    },
    { status: 201 }
  );
  }
);



