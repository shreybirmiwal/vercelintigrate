import { NextResponse } from "next/server";
import { integrationStore } from "@/lib/integrationStore";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { FREE_PLAN } from "@/lib/vercelPlans";
import { withRouteLogging } from "@/lib/requestLogging";
import { generateProtectionBypass } from "@/lib/vercelProtectionBypass";
import { getProjectByIdOrName, listProjects } from "@/lib/vercel";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ installationId: string }> };

function extractString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function getObj(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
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
  const resourceObj = getObj(b.resource);
  const projectObj = getObj(b.project) ?? getObj(resourceObj?.project);

  // Vercel can include different fields depending on the flow (Dashboard vs Deploy Button).
  const resourceId =
    extractString(b.resourceId) ||
    extractString(b.resource_id) ||
    extractString(b.id) ||
    `res_${Math.random().toString(16).slice(2)}`;

  const name =
    extractString(b.name) ||
    extractString(resourceObj?.name) ||
    `Resource ${resourceId.slice(-6)}`;

  const projectIdFromPayload =
    extractString(b.projectId) ||
    extractString(b.project_id) ||
    extractString(resourceObj?.projectId) ||
    extractString(resourceObj?.project_id) ||
    extractString(projectObj?.id) ||
    extractString(projectObj?.projectId) ||
    extractString(projectObj?.project_id) ||
    null;

  const productId = extractString(b.productId) || extractString(b.product_id) || null;

  // If the payload doesn't include a projectId (common for some Marketplace flows),
  // try to resolve it via the Vercel API using the project name (resource name often matches).
  let resolvedProjectId = projectIdFromPayload;
  let resolvedVia: "payload" | "getProject" | "listProjects" | "name_fallback" | null = resolvedProjectId
    ? "payload"
    : null;

  if (!resolvedProjectId && installation?.accessToken && name) {
    try {
      const direct = await getProjectByIdOrName({
        accessToken: installation.accessToken,
        teamId: installation.teamId ?? null,
        projectIdOrName: name,
      });
      if (direct?.id) {
        resolvedProjectId = direct.id;
        resolvedVia = "getProject";
      }
    } catch (err) {
      integrationStore.addEvent({
        type: "project.resolve_failed",
        installationId,
        resourceId,
        message: "getProjectByIdOrName failed",
        data: { name, error: String(err) },
      });
    }
  }

  if (!resolvedProjectId && installation?.accessToken && name) {
    try {
      const projects = await listProjects({
        accessToken: installation.accessToken,
        teamId: installation.teamId ?? null,
      });
      const match = projects.find((p) => p.name === name);
      if (match?.id) {
        resolvedProjectId = match.id;
        resolvedVia = "listProjects";
      }
    } catch (err) {
      integrationStore.addEvent({
        type: "project.resolve_failed",
        installationId,
        resourceId,
        message: "listProjects failed",
        data: { name, error: String(err) },
      });
    }
  }

  // As a final fallback, many Vercel endpoints accept {id-or-name}. If we still don't have an id,
  // use the resource name as a project key.
  const projectKey = resolvedProjectId ?? projectIdFromPayload ?? name;
  if (!resolvedVia && projectKey && projectKey === name) {
    resolvedVia = "name_fallback";
  }

  const existing = integrationStore.getResource(installationId, resourceId);
  const hasBypassForSameProject =
    Boolean(existing?.protectionBypass?.secret) &&
    Boolean(projectKey) &&
    existing?.projectId === projectKey;

  const record = integrationStore.upsertResource(installationId, resourceId, {
    name,
    projectId: projectKey,
    productId,
    raw: body,
  });

  integrationStore.addEvent({
    type: "resource.provisioned",
    installationId,
    resourceId: record.resourceId,
    message: `Resource provisioned: ${record.name ?? record.resourceId}`,
    data: {
      projectId: projectKey,
      projectIdFromPayload,
      resolvedVia,
      productId,
      payloadKeys: Object.keys(b).sort(),
    },
  });

  // Auto-generate a protection bypass token once we know which project this resource is connected to.
  if (!hasBypassForSameProject && installation?.accessToken && projectKey) {
    try {
      const result = await generateProtectionBypass({
        accessToken: installation.accessToken,
        projectId: projectKey,
        teamId: installation.teamId ?? null,
      });

      if (result?.secret) {
        integrationStore.upsertResource(installationId, resourceId, {
          name,
          projectId: projectKey,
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
          type: "bypass.gen",
          installationId,
          resourceId,
          message: `Generated protection bypass (${result.scope ?? "unknown-scope"})`,
          data: {
            projectId: projectKey,
            resolvedVia,
            scope: result.scope,
            createdAt: result.createdAt,
            secretMasked: maskToken(result.secret),
          },
        });
      } else {
        integrationStore.addEvent({
          type: "bypass.gen_empty",
          installationId,
          resourceId,
          message: "No protection bypass returned",
          data: { projectId: projectKey, resolvedVia },
        });
      }
    } catch (err) {
      integrationStore.addEvent({
        type: "bypass.gen_failed",
        installationId,
        resourceId,
        message: "Generate bypass failed",
        data: {
          projectId: projectKey,
          resolvedVia,
          teamId: installation?.teamId ?? null,
          error: String(err),
        },
      });
    }
  } else if (!hasBypassForSameProject) {
    integrationStore.addEvent({
      type: "bypass.gen_skipped",
      installationId,
      resourceId,
      message: "Bypass generation skipped",
      data: {
        hasAccessToken: Boolean(installation?.accessToken),
        projectIdFromPayload,
        resolvedProjectId,
        resolvedVia,
        projectKey,
        name,
      },
    });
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



