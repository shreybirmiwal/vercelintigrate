import { NextResponse } from "next/server";

export const runtime = "nodejs";

function safeNextUrl(baseOrigin: string, nextParam: string | null): URL | null {
  if (!nextParam) return null;

  // `next` is often an absolute Vercel dashboard URL. We'll allow:
  // - same-origin redirects
  // - vercel.com redirects (Marketplace install UX)
  try {
    const url = new URL(nextParam);
    if (url.origin === baseOrigin) return url;
    if (url.hostname === "vercel.com" || url.hostname.endsWith(".vercel.com")) return url;
    return null;
  } catch {
    // If it's a relative path, keep it on our origin.
    if (nextParam.startsWith("/")) return new URL(nextParam, baseOrigin);
    return null;
  }
}

/**
 * Vercel may redirect the user to the Integration's "Redirect Login URL"
 * after install/connecting flows, often with:
 * - `code` (for SSO / Sign in with Vercel style flows)
 * - `configurationId`, `teamId`
 * - `next` (where Vercel wants the user to land after we're done)
 *
 * For this minimal native Marketplace API demo, we do not perform any OAuth/SSO
 * exchange here. We just forward the user to `next` if provided.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const nextParam = url.searchParams.get("next");

  const connected = new URL("/connected", url.origin);
  // Preserve the `next` param so /connected can show a "Return to Vercel" button.
  if (nextParam) connected.searchParams.set("next", nextParam);
  const to = safeNextUrl(url.origin, nextParam) ?? connected;

  console.log("[test-integration] callback redirect", {
    hasCode: Boolean(url.searchParams.get("code")),
    configurationId: url.searchParams.get("configurationId"),
    teamId: url.searchParams.get("teamId") ?? url.searchParams.get("team_id"),
    redirectTo: to.toString(),
  });

  return NextResponse.redirect(to);
}


