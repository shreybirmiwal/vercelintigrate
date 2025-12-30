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

function decodeJwtPayloadNoVerify(authHeader: string | null): Record<string, unknown> | null {
  if (!authHeader) return null;
  const m = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const token = m[1];
  const parts = token.split(".");
  if (parts.length < 2) return null;

  const base64url = parts[1];
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);

  try {
    const json = JSON.parse(Buffer.from(padded, "base64").toString("utf8")) as unknown;
    return json && typeof json === "object" ? (json as Record<string, unknown>) : null;
  } catch {
    return null;
  }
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
    const metadataObj = getObj(b.metadata);

    // Derive account/team context from the Vercel JWT when the installation record is missing it.
    const jwtPayload = decodeJwtPayloadNoVerify(request.headers.get("authorization"));
    const accountIdFromJwt =
      extractString(jwtPayload?.account_id) || extractString(jwtPayload?.accountId) || null;
    const teamIdForVercel =
      installation?.teamId || (accountIdFromJwt?.startsWith("team_") ? accountIdFromJwt : null);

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

    // Known-good shape from Marketplace: metadata.projectId
    const projectIdFromMetadata =
      extractString(metadataObj?.projectId) || extractString(metadataObj?.project_id) || null;

    const projectNameFromMetadata =
      extractString(metadataObj?.projectName) || extractString(metadataObj?.project_name) || null;

    const projectIdFromPayload =
      projectIdFromMetadata ||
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
    let resolvedVia:
      | "metadata"
      | "payload"
      | "getProject"
      | "listProjects"
      | "name_fallback"
      | null = resolvedProjectId
        ? projectIdFromMetadata
          ? "metadata"
          : "payload"
        : null;

    if (!resolvedProjectId && installation?.accessToken && name) {
      try {
        const direct = await getProjectByIdOrName({
          accessToken: installation.accessToken,
          teamId: teamIdForVercel,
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
          teamId: teamIdForVercel,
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
        projectIdFromMetadata,
        projectIdFromPayload,
        resolvedVia,
        teamId: teamIdForVercel,
        productId,
        payloadKeys: Object.keys(b).sort(),
      },
    });

    // If we derived a team id from JWT and the installation record doesn't have it, persist it.
    if (!installation?.teamId && teamIdForVercel && installation) {
      integrationStore.upsertInstallation(installationId, {
        teamId: teamIdForVercel,
        configurationId: installation.configurationId ?? null,
        accessToken: installation.accessToken ?? null,
        billingPlan: installation.billingPlan,
        raw: installation.raw,
      });
    }

    let bypassSecret: string | null = hasBypassForSameProject
      ? existing?.protectionBypass?.secret ?? null
      : null;

    // For bypass generation, require a real Vercel project id (prj_...).
    const projectIdForBypass =
      (projectIdFromMetadata && projectIdFromMetadata.startsWith("prj_")
        ? projectIdFromMetadata
        : null) ||
      (resolvedProjectId && resolvedProjectId.startsWith("prj_") ? resolvedProjectId : null) ||
      null;

    // Auto-generate a protection bypass token once we know which project this resource is connected to.
    if (!hasBypassForSameProject && installation?.accessToken && projectIdForBypass) {
      try {
        const result = await generateProtectionBypass({
          accessToken: installation.accessToken,
          projectId: projectIdForBypass,
          teamId: teamIdForVercel,
        });

        if (result?.secret) {
          bypassSecret = result.secret;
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
              projectId: projectIdForBypass,
              resolvedVia,
              projectIdFromMetadata,
              projectIdFromPayload,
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
            data: {
              projectId: projectIdForBypass,
              resolvedVia,
              projectIdFromMetadata,
              projectIdFromPayload,
            },
          });
        }
      } catch (err) {
        integrationStore.addEvent({
          type: "bypass.gen_failed",
          installationId,
          resourceId,
          message: "Generate bypass failed",
          data: {
            projectId: projectIdForBypass,
            resolvedVia,
            teamId: teamIdForVercel,
            projectIdFromMetadata,
            projectIdFromPayload,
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
          teamId: teamIdForVercel,
          projectIdForBypass,
          projectIdFromPayload,
          resolvedProjectId,
          resolvedVia,
          projectKey,
          name,
        },
      });
    }

    const metadata = (b.metadata ?? null) as unknown;

    const metadataOut = {
      ...(metadata && typeof metadata === "object" ? (metadata as Record<string, unknown>) : {}),
      projectId: projectIdFromMetadata ?? projectIdFromPayload ?? "",
      projectName: projectNameFromMetadata ?? name,
    };

    const secrets: Array<{ name: string; value: string }> = [];
    if (bypassSecret) {
      secrets.push({ name: "VERCEL_AUTOMATION_BYPASS_SECRET", value: bypassSecret });
    }

    // Return a Vercel-shaped provisioning response.
    // (Vercel may validate billingPlan + secrets in Marketplace flows.)
    return NextResponse.json(
      {
        id: record.resourceId,
        ...(productId ? { productId } : {}),
        billingPlan: FREE_PLAN,
        name: record.name,
        status: "ready",
        metadata: metadataOut,
        secrets,
      },
      { status: 201 }
    );
  }
);



