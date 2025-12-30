import { Vercel } from "@vercel/sdk";

type BypassEntry = {
  createdAt?: number;
  scope?: "automation-bypass" | "integration-automation-bypass" | string;
};

function pickBestBypassSecret(entries: Record<string, BypassEntry>): string | null {
  const list = Object.entries(entries);
  if (list.length === 0) return null;

  // Newest first
  list.sort((a, b) => (b[1].createdAt ?? 0) - (a[1].createdAt ?? 0));

  // Prefer integration automation
  const bestIntegration = list.find(([, e]) => e.scope === "integration-automation-bypass");
  return bestIntegration?.[0] ?? list[0]?.[0] ?? null;
}

export async function generateProtectionBypass(opts: {
  accessToken: string;
  projectId: string;
  teamId?: string | null;
}): Promise<{ secret: string; scope?: string; createdAt?: number } | null> {
  const vercel = new Vercel({ bearerToken: opts.accessToken });

  const resp = await vercel.projects.updateProjectProtectionBypass({
    idOrName: opts.projectId,
    ...(opts.teamId ? { teamId: opts.teamId } : {}),
    requestBody: { generate: {} },
  } as any);

  const bypassEntries = ((resp as any)?.protectionBypass ?? {}) as Record<string, BypassEntry>;
  const secret = pickBestBypassSecret(bypassEntries);
  if (!secret) return null;

  const entry = bypassEntries[secret];
  return { secret, scope: entry?.scope, createdAt: entry?.createdAt };
}


