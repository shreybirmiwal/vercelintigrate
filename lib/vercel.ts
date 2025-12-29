// Minimal helpers for a Vercel Marketplace Integration install callback.

type OAuthTokenResponse = {
  access_token: string;
  token_type?: string;
  user_id?: string;
  team_id?: string;
};

export async function exchangeCodeForAccessToken(opts: {
  code: string;
  redirectUri: string;
}): Promise<{ accessToken: string; raw: OAuthTokenResponse }> {
  const clientId = process.env.INTEGRATION_CLIENT_ID;
  const clientSecret = process.env.INTEGRATION_CLIENT_SECRET;

  if (!clientId) throw new Error("Missing env INTEGRATION_CLIENT_ID");
  if (!clientSecret) throw new Error("Missing env INTEGRATION_CLIENT_SECRET");

  const res = await fetch("https://api.vercel.com/v2/oauth/access_token", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code: opts.code,
      redirect_uri: opts.redirectUri,
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `Failed to exchange code for token: ${res.status} ${res.statusText} ${text}`
    );
  }

  const json = JSON.parse(text) as OAuthTokenResponse;
  if (!json?.access_token) {
    throw new Error(`Token response missing access_token: ${text}`);
  }

  return { accessToken: json.access_token, raw: json };
}

export type VercelProject = {
  id: string;
  name: string;
};

export async function listProjects(opts: {
  accessToken: string;
  teamId?: string | null;
}): Promise<VercelProject[]> {
  const url = new URL("https://api.vercel.com/v9/projects");
  if (opts.teamId) url.searchParams.set("teamId", opts.teamId);

  const res = await fetch(url, {
    method: "GET",
    headers: {
      authorization: `Bearer ${opts.accessToken}`,
      accept: "application/json",
    },
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `Failed to list projects: ${res.status} ${res.statusText} ${text}`
    );
  }

  const json = JSON.parse(text) as { projects?: unknown[] };
  const projects = Array.isArray(json.projects) ? json.projects : [];

  return projects
    .map((p) => {
      const project = p as { id?: unknown; name?: unknown };
      if (typeof project.id !== "string" || typeof project.name !== "string") {
        return null;
      }
      return { id: project.id, name: project.name } satisfies VercelProject;
    })
    .filter((p): p is VercelProject => Boolean(p));
}


