import { integrationStore } from "@/lib/integrationStore";

export const dynamic = "force-dynamic";

function maskToken(token: string) {
  if (token.length <= 10) return "********";
  return `${token.slice(0, 6)}…${token.slice(-4)}`;
}

export default async function AdminPage() {
  const installations = integrationStore.listInstallations();
  const events = integrationStore.listEvents(100);

  return (
    <div className="min-h-screen bg-zinc-50 px-6 py-10 font-sans text-zinc-900 dark:bg-black dark:text-zinc-50">
      <main className="mx-auto w-full max-w-5xl space-y-8">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Integration Admin</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            In-memory status for this dev server process.
          </p>
          <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-1 text-sm dark:border-white/15 dark:bg-white/5">
            <span
              className={`h-2 w-2 rounded-full ${
                installations.length ? "bg-emerald-500" : "bg-zinc-400"
              }`}
            />
            <span className="text-zinc-700 dark:text-zinc-200">
              {installations.length ? "Connected" : "Not connected"}
            </span>
            <span className="text-zinc-500 dark:text-zinc-400">
              ({installations.length} installation{installations.length === 1 ? "" : "s"})
            </span>
          </div>
        </header>

        <section className="rounded-xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-white/5">
          <h2 className="text-lg font-medium">Installations</h2>
          <div className="mt-4 space-y-3">
            {installations.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">No installations stored yet.</p>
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
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="text-xs text-zinc-600 dark:text-zinc-400">
                      <div>createdAt: {inst.createdAt}</div>
                      <div>updatedAt: {inst.updatedAt}</div>
                      <div>configurationId: {inst.configurationId ?? "null"}</div>
                      <div>
                        accessToken: {inst.accessToken ? maskToken(inst.accessToken) : "null"}
                      </div>
                    </div>
                    <pre className="overflow-auto rounded-lg bg-black/5 p-3 text-xs dark:bg-white/10">
                      {JSON.stringify(inst.raw, null, 2)}
                    </pre>
                  </div>

                  <div className="mt-4">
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
                            ) : null}
                            <pre className="mt-3 overflow-auto rounded-lg bg-black/5 p-3 text-xs dark:bg-white/10">
                              {JSON.stringify(r.raw, null, 2)}
                            </pre>
                          </details>
                        ))
                      )}
                    </div>
                  </div>
                </details>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-white/5">
          <h2 className="text-lg font-medium">Events</h2>
          <div className="mt-3 space-y-2">
            {events.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">No events yet.</p>
            ) : (
              events.map((e) => (
                <details
                  key={e.id}
                  className="rounded-lg border border-black/10 p-3 dark:border-white/15"
                >
                  <summary className="cursor-pointer text-sm">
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
        </section>
      </main>
    </div>
  );
}


