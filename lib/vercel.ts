// Minimal helpers for a Vercel Marketplace (native) integration.

export type VercelProject = {
  id: string;
  name: string;
  link?: { org?: string; repo?: string };
};

export type VercelTeam = {
  id: string;
  slug?: string;
  name?: string;
};

export type VercelScopeError = {
  stage: "listProjects" | "listTeams";
  teamId: string | null;
  error: string;
};

function isNotNull<T>(value: T | null): value is T {
  return value !== null;
}

export async function listTeams(opts: { accessToken: string }): Promise<VercelTeam[]> {
  const url = new URL("https://api.vercel.com/v2/teams");

  const res = await fetch(url, {
    method: "GET",
    headers: {
      authorization: `Bearer ${opts.accessToken}`,
      accept: "application/json",
    },
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Failed to list teams: ${res.status} ${res.statusText} ${text}`);
  }

  const json = JSON.parse(text) as { teams?: unknown[] };
  const teams = Array.isArray(json.teams) ? json.teams : [];

  return teams
    .map((t) => {
      const team = t as { id?: unknown; slug?: unknown; name?: unknown };
      if (typeof team.id !== "string") return null;
      const rec: VercelTeam = { id: team.id };
      if (typeof team.slug === "string") rec.slug = team.slug;
      if (typeof team.name === "string") rec.name = team.name;
      return rec;
    })
    .filter((t): t is VercelTeam => Boolean(t));
}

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

  const json = JSON.parse(text) as { id?: unknown; name?: unknown; link?: unknown };
  if (typeof json.id !== "string" || typeof json.name !== "string") return null;
  const linkObj = json.link && typeof json.link === "object" ? (json.link as any) : null;
  const link = linkObj
    ? {
        org: typeof linkObj.org === "string" ? linkObj.org : undefined,
        repo: typeof linkObj.repo === "string" ? linkObj.repo : undefined,
      }
    : undefined;
  return { id: json.id, name: json.name, ...(link ? { link } : {}) };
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
      const project = p as { id?: unknown; name?: unknown; link?: unknown };
      if (typeof project.id !== "string" || typeof project.name !== "string") {
        return null;
      }
      const linkObj = project.link && typeof project.link === "object" ? (project.link as any) : null;
      const link = linkObj
        ? {
            org: typeof linkObj.org === "string" ? linkObj.org : undefined,
            repo: typeof linkObj.repo === "string" ? linkObj.repo : undefined,
          }
        : undefined;
      return { id: project.id, name: project.name, ...(link ? { link } : {}) } as VercelProject;
    })
    .filter(isNotNull);
}

export async function listProjectsAcrossScopes(opts: {
  accessToken: string;
  preferredTeamId?: string | null;
}): Promise<{ projects: VercelProject[]; teamIdsTried: Array<string | null>; errors: VercelScopeError[] }> {
  const seen = new Map<string, VercelProject>();
  const teamIdsTried: Array<string | null> = [];
  const errors: VercelScopeError[] = [];

  async function addFrom(teamId: string | null) {
    teamIdsTried.push(teamId);
    try {
      const projects = await listProjects({ accessToken: opts.accessToken, teamId });
      for (const p of projects) {
        if (!seen.has(p.id)) seen.set(p.id, p);
      }
    } catch (err) {
      errors.push({ stage: "listProjects", teamId, error: String(err) });
    }
  }

  // Prefer the installation teamId (if present)
  if (opts.preferredTeamId) {
    await addFrom(opts.preferredTeamId);
  }

  // Also include personal scope
  await addFrom(null);

  // And any teams accessible to this token
  let teams: VercelTeam[] = [];
  try {
    teams = await listTeams({ accessToken: opts.accessToken });
  } catch (err) {
    errors.push({ stage: "listTeams", teamId: null, error: String(err) });
  }

  for (const t of teams) {
    if (t.id && t.id !== opts.preferredTeamId) {
      await addFrom(t.id);
    }
  }

  return { projects: Array.from(seen.values()), teamIdsTried, errors };
}


