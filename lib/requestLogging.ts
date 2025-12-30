import { NextResponse } from "next/server";

type RouteHandler<Context> = (
  request: Request,
  context: Context
) => Response | Promise<Response>;

function logRequest(
  method: string,
  routeLabel: string,
  status: number,
  durationMs: number
) {
  // Intentionally minimal: no error details, no stack traces, no request bodies.
  console.log(
    `[test-integration] ${method} ${routeLabel} ${status} ${durationMs}ms`
  );
}

/**
 * Wraps a Next.js route handler with minimal request logging.
 *
 * - Logs: METHOD + routeLabel + status code + duration
 * - On thrown errors: returns a generic 500 and logs only "500"
 */
export function withRouteLogging<Context>(
  routeLabel: string,
  handler: RouteHandler<Context>
): RouteHandler<Context> {
  return async (request: Request, context: Context) => {
    const start = Date.now();
    try {
      const res = await handler(request, context);
      logRequest(request.method, routeLabel, res.status, Date.now() - start);
      return res;
    } catch {
      logRequest(request.method, routeLabel, 500, Date.now() - start);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  };
}


