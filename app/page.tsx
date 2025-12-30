import { integrationStore } from "@/lib/integrationStore";

export const dynamic = "force-dynamic";

function maskToken(token: string) {
  if (token.length <= 10) return "********";
  return `${token.slice(0, 6)}…${token.slice(-4)}`;
}

export default async function Home() {
  const installations = integrationStore.listInstallations();
  const events = integrationStore.listEvents(50);

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="w-full max-w-2xl px-6 py-16 text-zinc-900 dark:text-zinc-50">
        <h1 className="text-3xl font-semibold tracking-tight">
          Test Vercel Marketplace Integration (Native)
        </h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          This app implements the minimal <strong>native Marketplace API</strong>{" "}
          partner endpoints Vercel calls during install + provisioning:{" "}
          <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">
            /v1/installations/:installationId
          </code>
          {" "}
          and{" "}
          <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">
            /v1/installations/:installationId/resources
          </code>
          .
        </p>

        <div className="mt-8 space-y-3 rounded-xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-black">
          <h2 className="text-lg font-medium">What to do</h2>
          <ol className="list-decimal space-y-2 pl-5 text-zinc-700 dark:text-zinc-300">
            <li>Create a Marketplace Integration in the Vercel Integrations Console.</li>
            <li>
              Set Base URL to{" "}
              <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">
                https://&lt;your-app&gt;
              </code>
              .
            </li>
            <li>
              Install the integration (“Add Integration”) and watch your logs for:{" "}
              <span className="font-medium"> installation upserted</span>.
            </li>
            <li>
              Connect it to a project (add a resource) and watch your logs for:{" "}
              <span className="font-medium"> resource provisioned</span> and{" "}
              <span className="font-medium"> bypass generated</span>.
            </li>
          </ol>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a
            className="inline-flex h-11 items-center justify-center rounded-full border border-black/10 px-5 text-sm font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            href="/admin"
          >
            Viewer (local state)
          </a>
          <a
            className="inline-flex h-11 items-center justify-center rounded-full bg-zinc-900 px-5 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-50 dark:text-black dark:hover:bg-zinc-200"
            href="https://vercel.com/docs/integrations/create-integration/marketplace-api/reference"
            target="_blank"
            rel="noreferrer"
          >
            Marketplace API reference
          </a>
          <a
            className="inline-flex h-11 items-center justify-center rounded-full border border-black/10 px-5 text-sm font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            href="https://github.com/vercel/example-marketplace-integration"
            target="_blank"
            rel="noreferrer"
          >
            Vercel example repo
          </a>
        </div>

        <section className="mt-10 rounded-xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-black">
          <h2 className="text-lg font-medium">In-memory dashboard</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Live state from this dev server process.
          </p>

          <div className="mt-4 space-y-3">
            {installations.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                No installations stored yet.
              </p>
            ) : (
              installations.map((inst) => (
                <details
                  key={inst.installationId}
                  className="rounded-lg border border-black/10 p-3 dark:border-white/15"
                >
                  <summary className="cursor-pointer text-sm font-medium">
                    {inst.installationId}{" "}
                    <span className="ml-2 font-normal text-zinc-500 dark:text-zinc-400">
                      teamId={inst.teamId ?? "null"} token={inst.accessToken ? "yes" : "no"}
                    </span>
                  </summary>

                  <div className="mt-3">
                    <h3 className="text-sm font-medium">Resources</h3>
                    <div className="mt-2 space-y-2">
                      {integrationStore.listResources(inst.installationId).length === 0 ? (
                        <p className="text-sm text-zinc-600 dark:text-zinc-400">No resources yet.</p>
                      ) : (
                        integrationStore.listResources(inst.installationId).map((r) => (
                          <details
                            key={r.resourceId}
                            className="rounded-lg border border-black/10 p-3 dark:border-white/15"
                          >
                            <summary className="cursor-pointer text-sm font-medium">
                              {r.name ?? r.resourceId}{" "}
                              <span className="ml-2 font-normal text-zinc-500 dark:text-zinc-400">
                                resourceId={r.resourceId} projectId={r.projectId ?? "?"}
                              </span>
                            </summary>
                            {r.protectionBypass?.secret ? (
                              <div className="mt-3 rounded-lg bg-black/5 p-3 text-xs text-zinc-700 dark:bg-white/10 dark:text-zinc-200">
                                <div>
                                  protectionBypass: {maskToken(r.protectionBypass.secret)}
                                  {r.protectionBypass.scope
                                    ? ` · ${r.protectionBypass.scope}`
                                    : ""}
                                </div>
                                <div className="mt-2">
                                  <span className="text-zinc-500 dark:text-zinc-400">secret:</span>{" "}
                                  <code className="break-all rounded bg-black/10 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">
                                    {r.protectionBypass.secret}
                                  </code>
                                </div>
                                <div className="mt-1 text-zinc-500 dark:text-zinc-400">
                                  generatedAt: {r.protectionBypass.generatedAt}
                                </div>
                              </div>
                            ) : (
                              <div className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                                protectionBypass: (not generated yet)
                              </div>
                            )}
                          </details>
                        ))
                      )}
                    </div>
                  </div>
                </details>
              ))
            )}
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-medium">Events</h3>
            <div className="mt-2 space-y-2">
              {events.length === 0 ? (
                <p className="text-sm text-zinc-600 dark:text-zinc-400">No events yet.</p>
              ) : (
                events.map((e) => (
                  <details
                    key={e.id}
                    className="rounded-lg border border-black/10 p-3 text-sm dark:border-white/15"
                  >
                    <summary className="cursor-pointer">
                      <span className="font-medium">{e.type}</span>{" "}
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {e.at}
                        {e.installationId ? ` · ${e.installationId}` : ""}
                        {e.resourceId ? ` · ${e.resourceId}` : ""}
                      </span>
                      {e.message ? (
                        <span className="ml-2 text-zinc-700 dark:text-zinc-200">{e.message}</span>
                      ) : null}
                    </summary>
                    {typeof e.data !== "undefined" ? (
                      <pre className="mt-3 overflow-auto rounded-lg bg-black/5 p-3 text-xs dark:bg-white/10">
                        {JSON.stringify(e.data, null, 2)}
                      </pre>
                    ) : null}
                  </details>
                ))
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
