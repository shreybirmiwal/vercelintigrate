// Minimal helpers for a Vercel Marketplace (native) integration.

export type VercelProject = {
  id: string;
  name: string;
};

export async function getProjectByIdOrName(opts: {
  accessToken: string;
  teamId?: string | null;
  projectIdOrName: string;
}): Promise<VercelProject | null> {
  const url = new URL(
    `https://api.vercel.com/v9/projects/${encodeURIComponent(opts.projectIdOrName)}`
  );
  if (opts.teamId) url.searchParams.set("teamId", opts.teamId);

  const res = await fetch(url, {
    method: "GET",
    headers: {
      authorization: `Bearer ${opts.accessToken}`,
      accept: "application/json",
    },
  });

  const text = await res.text();
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Failed to get project: ${res.status} ${res.statusText} ${text}`);
  }

  const json = JSON.parse(text) as { id?: unknown; name?: unknown };
  if (typeof json.id !== "string" || typeof json.name !== "string") return null;
  return { id: json.id, name: json.name };
}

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


