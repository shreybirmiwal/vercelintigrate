type BypassEntry = {
  scope?: string;
  createdAt?: number;
};

async function postGenerate(url: URL, accessToken: string): Promise<{ ok: boolean; status: number; statusText: string; text: string }> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify({ generate: {} }),
  });

  const text = await res.text();
  return { ok: res.ok, status: res.status, statusText: res.statusText, text };
}

export async function generateProtectionBypass(opts: {
  accessToken: string;
  projectId: string;
  teamId?: string | null;
}): Promise<{ secret: string; scope?: string; createdAt?: number } | null> {
  const basePaths = ["v9", "v10", "v1"];
  const attempted: string[] = [];
  let text: string | null = null;

  for (const v of basePaths) {
    const url = new URL(
      `https://api.vercel.com/${v}/projects/${encodeURIComponent(opts.projectId)}/protection-bypass`
    );
    if (opts.teamId) url.searchParams.set("teamId", opts.teamId);
    attempted.push(url.toString());

    const res = await postGenerate(url, opts.accessToken);
    if (res.ok) {
      text = res.text;
      break;
    }

    // If not found, try other API versions.
    if (res.status === 404) continue;

    throw new Error(`Generate protection bypass failed: ${res.status} ${res.statusText} ${res.text}`);
  }

  if (!text) {
    throw new Error(`Generate protection bypass failed: 404 Not Found (tried: ${attempted.join(", ")})`);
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


