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

function htmlEscape(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Vercel may redirect the user to the Integration's "Redirect Login URL"
 * after install/connecting flows, often with:
 * - `code` (for SSO / Sign in with Vercel style flows)
 * - `configurationId`, `teamId`
 * - `next` (where Vercel wants the user to land after we're done)
 *
 * For this minimal native Marketplace API demo, we do not perform any OAuth/SSO
 * exchange here.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const nextParam = url.searchParams.get("next");
  const code = url.searchParams.get("code");

  // If Vercel is attempting a "connect existing account" style flow (SSO/OAuth),
  // block it explicitly so users must create a new account instead.
  if (code) {
    console.log("[test-integration] callback blocked (connect existing not supported)", {
      hasCode: true,
      configurationId: url.searchParams.get("configurationId"),
      teamId: url.searchParams.get("teamId") ?? url.searchParams.get("team_id"),
      hasNext: Boolean(nextParam),
    });

    const supportUrl = process.env.SIGNUP_URL ?? "";
    const body = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Connection not supported</title>
    <style>
      :root { color-scheme: light dark; }
      body { font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; margin: 0; padding: 48px 20px; background: #fafafa; color: #111; }
      @media (prefers-color-scheme: dark) { body { background: #000; color: #fafafa; } .card { border-color: rgba(255,255,255,0.15); background: rgba(255,255,255,0.04); } .muted { color: rgba(255,255,255,0.7); } .btn { background: #fafafa; color: #000; } .btn-secondary { border-color: rgba(255,255,255,0.18); color: #fafafa; } }
      .card { max-width: 720px; margin: 0 auto; border: 1px solid rgba(0,0,0,0.1); border-radius: 16px; padding: 20px 18px; background: #fff; }
      h1 { font-size: 22px; margin: 0 0 8px; }
      p { margin: 0 0 12px; line-height: 1.45; }
      .muted { color: rgba(0,0,0,0.65); font-size: 14px; }
      .actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 16px; }
      .btn { display: inline-flex; align-items: center; justify-content: center; height: 40px; padding: 0 14px; border-radius: 999px; text-decoration: none; font-size: 14px; font-weight: 600; background: #111; color: #fff; }
      .btn-secondary { background: transparent; color: #111; border: 1px solid rgba(0,0,0,0.14); }
      code { background: rgba(0,0,0,0.06); padding: 2px 6px; border-radius: 8px; }
      @media (prefers-color-scheme: dark) { code { background: rgba(255,255,255,0.10); } }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Connecting an existing account isn’t supported</h1>
      <p class="muted">This integration only supports creating a new account during setup.</p>
      <p class="muted">Close this window and choose <code>Create new</code> in Vercel to continue.</p>
      <div class="actions">
        ${supportUrl ? `<a class="btn" href="${htmlEscape(supportUrl)}" target="_blank" rel="noreferrer">Create a new account</a>` : ""}
        <a class="btn btn-secondary" href="/">Back home</a>
      </div>
    </div>
  </body>
</html>`;

    return new NextResponse(body, {
      status: 400,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  const connected = new URL("/connected", url.origin);
  // Preserve the `next` param so /connected can show a "Return to Vercel" button.
  if (nextParam) connected.searchParams.set("next", nextParam);
  const to = safeNextUrl(url.origin, nextParam) ?? connected;

  console.log("[test-integration] callback redirect", {
    hasCode: Boolean(code),
    configurationId: url.searchParams.get("configurationId"),
    teamId: url.searchParams.get("teamId") ?? url.searchParams.get("team_id"),
    redirectTo: to.toString(),
  });

  return NextResponse.redirect(to);
}



