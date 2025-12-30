import { NextResponse } from "next/server";
import { integrationStore } from "@/lib/integrationStore";
import { requireVercelAuth } from "@/lib/vercelAuth";
import { listProjects } from "@/lib/vercel";
import { withRouteLogging } from "@/lib/requestLogging";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ installationId: string }> };

const routeLabel = "v1/installations/[installationId]";

export const GET = withRouteLogging<RouteContext>(routeLabel, async (request, context) => {
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  const { installationId } = await context.params;
  const installation = integrationStore.getInstallation(installationId);
  if (!installation) {
    return NextResponse.json({ error: "Installation not found" }, { status: 404 });
  }

  // Return the raw payload we stored on upsert. Vercel uses this endpoint to check existence.
  return NextResponse.json(installation.raw, { status: 200 });
});

export const PUT = withRouteLogging<RouteContext>(routeLabel, async (request, context) => {
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  const { installationId } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;

  const account =
    typeof b.account === "object" && b.account ? (b.account as Record<string, unknown>) : null;

  const teamId =
    (typeof b.teamId === "string" && b.teamId) ||
    (typeof b.team_id === "string" && b.team_id) ||
    (typeof b.accountId === "string" && b.accountId) ||
    (typeof b.account_id === "string" && b.account_id) ||
    (typeof account?.teamId === "string" && (account.teamId as string)) ||
    (typeof account?.team_id === "string" && (account.team_id as string)) ||
    (typeof account?.id === "string" && (account.id as string)) ||
    null;

  const configurationId =
    (typeof b.configurationId === "string" && b.configurationId) ||
    (typeof b.configuration_id === "string" && b.configuration_id) ||
    null;

  const credentials = (b.credentials ?? null) as
    | { access_token?: unknown; accessToken?: unknown }
    | null;

  const accessToken =
    (typeof credentials?.access_token === "string" && credentials.access_token) ||
    (typeof credentials?.accessToken === "string" && credentials.accessToken) ||
    null;

  const billingPlan = (b.billingPlan ?? b.billing_plan ?? null) as unknown;

  integrationStore.upsertInstallation(installationId, {
    teamId,
    configurationId,
    accessToken,
    billingPlan,
    raw: body,
  });

  integrationStore.addEvent({
    type: "installation.upserted",
    installationId,
    message: accessToken ? "Installation upserted (token present)" : "Installation upserted (no token)",
    data: { teamId, configurationId, hasAccessToken: Boolean(accessToken) },
  });

  // Optional: demonstrate calling Vercel API using the installation token.
  if (accessToken) {
    try {
      const projects = await listProjects({ accessToken, teamId });
      integrationStore.addEvent({
        type: "vercel.projects.listed",
        installationId,
        message: `Listed projects: ${projects.length}`,
        data: { projectCount: projects.length },
      });
    } catch {
      integrationStore.addEvent({
        type: "vercel.projects.list_failed",
        installationId,
        message: "listProjects failed",
      });
    }
  }

  // Marketplace API allows a 204 response here. Returning no body avoids strict schema
  // validation issues (e.g. billingPlan expecting an object).
  return new NextResponse(null, { status: 204 });
});

export const DELETE = withRouteLogging<RouteContext>(
  routeLabel,
  async (request, context) => {
  const maybeAuth = requireVercelAuth(request);
  if (maybeAuth) return maybeAuth;

  const { installationId } = await context.params;
  integrationStore.deleteInstallation(installationId);
  integrationStore.addEvent({
    type: "installation.deleted",
    installationId,
    message: "Installation deleted",
  });
  return new NextResponse(null, { status: 204 });
  }
);


