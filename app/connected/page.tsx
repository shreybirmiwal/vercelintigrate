export default function ConnectedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="w-full max-w-xl px-6 py-16 text-center text-zinc-900 dark:text-zinc-50">
        <h1 className="text-3xl font-semibold tracking-tight">Connected</h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          Your integration callback completed. Check your deployment logs for:
          <br />
          <span className="font-medium">connected</span> +{" "}
          <span className="font-medium">projects</span>.
        </p>
        <div className="mt-8">
          <a
            className="inline-flex h-11 items-center justify-center rounded-full border border-black/10 px-5 text-sm font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            href="/"
          >
            Back home
          </a>
        </div>
      </main>
    </div>
  );
}


