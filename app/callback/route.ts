import { NextResponse } from "next/server";
import { exchangeCodeForAccessToken, listProjects } from "@/lib/vercel";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  // Vercel includes these on Marketplace installs (useful for logging/debugging)
  const configurationId = url.searchParams.get("configurationId");
  const teamId = url.searchParams.get("teamId") ?? url.searchParams.get("team_id");

  if (!code) {
    return NextResponse.json(
      { error: "Missing required query param: code" },
      { status: 400 }
    );
  }

  // Must match the Redirect Login URL configured in the Integrations Console.
  const redirectUri = `${url.origin}/callback`;

  const { accessToken, raw } = await exchangeCodeForAccessToken({
    code,
    redirectUri,
  });

  const projects = await listProjects({ accessToken, teamId });

  console.log("[test-integration] connected", {
    configurationId,
    teamId,
    tokenTeamId: raw.team_id,
    tokenUserId: raw.user_id,
    projectCount: projects.length,
  });

  console.log(
    "[test-integration] projects",
    projects.map((p) => ({ id: p.id, name: p.name }))
  );

  return NextResponse.redirect(new URL("/connected", url));
}


