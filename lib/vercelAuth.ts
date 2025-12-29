import { NextResponse } from "next/server";

/**
 * Vercel Marketplace Partner API endpoints are expected to be protected by:
 * - "User Authentication" for some endpoints (user-scoped identity)
 * - "System Authentication" for others (Vercel system-to-partner calls)
 *
 * This demo repo does NOT implement full JWT verification yet.
 *
 * For local testing, set `VERCEL_AUTH_REQUIRED=0` (default) to allow requests.
 * For stricter behavior, set `VERCEL_AUTH_REQUIRED=1` to require an Authorization header.
 */
export function requireVercelAuth(request: Request): NextResponse | null {
  const required = process.env.VERCEL_AUTH_REQUIRED === "1";
  if (!required) return null;

  const auth = request.headers.get("authorization");
  if (!auth) {
    return NextResponse.json(
      { error: "Missing Authorization header" },
      { status: 403 }
    );
  }
  return null;
}


