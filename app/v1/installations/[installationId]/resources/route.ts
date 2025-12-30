import { NextResponse } from "next/server";
import { integrationStore } from "@/lib/integrationStore";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { FREE_PLAN } from "@/lib/vercelPlans";
import { withRouteLogging } from "@/lib/requestLogging";
import { generateProtectionBypass } from "@/lib/vercelProtectionBypass";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ installationId: string }> };

function extractString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function maskToken(token: string) {
  if (token.length <= 10) return "********";
  return `${token.slice(0, 6)}…${token.slice(-4)}`;
}

const routeLabel = "v1/installations/[installationId]/resources";

export const POST = withRouteLogging<RouteContext>(
  routeLabel,
  async (request: Request, context: RouteContext) => {
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  const { installationId } = await context.params;
  const installation = integrationStore.getInstallation(installationId);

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

  const existing = integrationStore.getResource(installationId, resourceId);
  const hasBypassForSameProject =
    Boolean(existing?.protectionBypass?.secret) &&
    Boolean(projectId) &&
    existing?.projectId === projectId;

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

  // Auto-generate a protection bypass token once we know which project this resource is connected to.
  if (!hasBypassForSameProject && installation?.accessToken && projectId) {
    try {
      const result = await generateProtectionBypass({
        accessToken: installation.accessToken,
        projectId,
        teamId: installation.teamId ?? null,
      });

      if (result?.secret) {
        integrationStore.upsertResource(installationId, resourceId, {
          name,
          projectId,
          productId,
          raw: body,
          protectionBypass: {
            secret: result.secret,
            scope: result.scope,
            createdAt: result.createdAt,
            generatedAt: new Date().toISOString(),
          },
        });

        integrationStore.addEvent({
          type: "bypass.generated",
          installationId,
          resourceId,
          message: `Generated protection bypass (${result.scope ?? "unknown-scope"})`,
          data: {
            projectId,
            scope: result.scope,
            createdAt: result.createdAt,
            secretMasked: maskToken(result.secret),
          },
        });
      } else {
        integrationStore.addEvent({
          type: "bypass.generated_empty",
          installationId,
          resourceId,
          message: "No protection bypass returned",
          data: { projectId },
        });
      }
    } catch (err) {
      integrationStore.addEvent({
        type: "bypass.generate_failed",
        installationId,
        resourceId,
        message: "Generate bypass failed",
        data: { projectId, error: String(err) },
      });
    }
  }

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



