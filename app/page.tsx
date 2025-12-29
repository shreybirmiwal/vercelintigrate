export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="w-full max-w-2xl px-6 py-16 text-zinc-900 dark:text-zinc-50">
        <h1 className="text-3xl font-semibold tracking-tight">
          Test Vercel Marketplace Integration
        </h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          This app implements a minimal Marketplace install callback at{" "}
          <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">
            /callback
          </code>
          . On successful install it server-logs that you&apos;re connected and
          logs your Vercel projects.
        </p>

        <div className="mt-8 space-y-3 rounded-xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-black">
          <h2 className="text-lg font-medium">What to do</h2>
          <ol className="list-decimal space-y-2 pl-5 text-zinc-700 dark:text-zinc-300">
            <li>Create a Marketplace Integration in the Vercel Integrations Console.</li>
            <li>
              Set Redirect Login URL to{" "}
              <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">
                https://&lt;your-app&gt;/callback
              </code>
              .
            </li>
            <li>
              Add env vars{" "}
              <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">
                INTEGRATION_CLIENT_ID
              </code>{" "}
              and{" "}
              <code className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">
                INTEGRATION_CLIENT_SECRET
              </code>{" "}
              to this project.
            </li>
            <li>Install the integration (“Add Integration”) and watch the logs.</li>
          </ol>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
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
      </main>
    </div>
  );
}
