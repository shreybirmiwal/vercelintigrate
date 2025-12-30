type BypassEntry = {
  scope?: string;
  createdAt?: number;
};

export async function generateProtectionBypass(opts: {
  accessToken: string;
  projectId: string;
  teamId?: string | null;
}): Promise<{ secret: string; scope?: string; createdAt?: number } | null> {
  const url = new URL(
    `https://api.vercel.com/v9/projects/${encodeURIComponent(opts.projectId)}/protection-bypass`
  );
  if (opts.teamId) url.searchParams.set("teamId", opts.teamId);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${opts.accessToken}`,
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify({ generate: {} }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Generate protection bypass failed: ${res.status} ${res.statusText} ${text}`);
  }

  const json = JSON.parse(text) as { protectionBypass?: Record<string, BypassEntry> };
  const bypassEntries = (json.protectionBypass ?? {}) as Record<string, BypassEntry>;

  let bestSecret: string | null = null;
  let bestEntry: BypassEntry | null = null;

  for (const [secret, entry] of Object.entries(bypassEntries)) {
    if (!bestEntry) {
      bestSecret = secret;
      bestEntry = entry;
      continue;
    }

    // Prefer integration-automation-bypass (native integration) over regular automation-bypass
    if (
      entry.scope === "integration-automation-bypass" &&
      bestEntry.scope !== "integration-automation-bypass"
    ) {
      bestSecret = secret;
      bestEntry = entry;
      continue;
    }

    // If same scope, prefer newer
    if (
      entry.scope === bestEntry.scope &&
      typeof entry.createdAt === "number" &&
      typeof bestEntry.createdAt === "number" &&
      entry.createdAt > bestEntry.createdAt
    ) {
      bestSecret = secret;
      bestEntry = entry;
    }
  }

  if (!bestSecret) return null;
  return { secret: bestSecret, scope: bestEntry?.scope, createdAt: bestEntry?.createdAt };
}


