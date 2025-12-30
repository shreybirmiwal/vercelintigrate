import { integrationStore } from "@/lib/integrationStore";
import { generateProtectionBypass } from "@/lib/vercelProtectionBypass";

function maskToken(token: string) {
  if (token.length <= 10) return "********";
  return `${token.slice(0, 6)}…${token.slice(-4)}`;
}

export default async function AdminPage() {
  async function generateBypassAction(formData: FormData) {
    "use server";

    const installationId = String(formData.get("installationId") ?? "");
    const projectId = String(formData.get("projectId") ?? "");

    const installation = integrationStore.getInstallation(installationId);
    if (!installation?.accessToken) {
      integrationStore.addEvent({
        type: "bypass.generate_failed",
        installationId,
        message: "No access token stored for installation",
        data: { projectId },
      });
      return;
    }

    try {
      const result = await generateProtectionBypass({
        accessToken: installation.accessToken,
        projectId,
        teamId: installation.teamId ?? null,
      });

      integrationStore.addEvent({
        type: "bypass.generated",
        installationId,
        message: result
          ? `Generated protection bypass (${result.scope ?? "unknown-scope"})`
          : "No protection bypass returned",
        data: result ? { projectId, ...result, secretMasked: maskToken(result.secret) } : { projectId },
      });
    } catch (err) {
      integrationStore.addEvent({
        type: "bypass.generate_failed",
        installationId,
        message: "Generate bypass failed",
        data: { projectId, error: String(err) },
      });
    }
  }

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
          <h2 className="text-lg font-medium">Generate protection bypass token</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Uses the stored installation access token to request a bypass secret for a Vercel project.
          </p>

          <form action={generateBypassAction} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              className="h-10 flex-1 rounded-lg border border-black/10 bg-transparent px-3 text-sm dark:border-white/15"
              name="installationId"
              placeholder="installationId (icfg_...)"
              required
            />
            <input
              className="h-10 flex-1 rounded-lg border border-black/10 bg-transparent px-3 text-sm dark:border-white/15"
              name="projectId"
              placeholder="projectId (prj_...)"
              required
            />
            <button className="h-10 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-50 dark:text-black dark:hover:bg-zinc-200">
              Generate
            </button>
          </form>

          <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
            Note: endpoint path may differ across Vercel API versions. If it fails, the error will show up in Events.
          </p>
        </section>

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


