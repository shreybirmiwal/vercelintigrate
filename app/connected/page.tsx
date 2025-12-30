import { redirect } from "next/navigation";
import Link from "next/link";

function isAllowedNextUrl(nextParam: string | undefined): string | null {
  if (!nextParam) return null;
  try {
    const url = new URL(nextParam);
    if (url.hostname === "vercel.com" || url.hostname.endsWith(".vercel.com")) {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export default async function ConnectedPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = searchParams ? await searchParams : undefined;
  const nextRaw = sp?.next;
  const next =
    typeof nextRaw === "string"
      ? isAllowedNextUrl(nextRaw)
      : Array.isArray(nextRaw)
        ? isAllowedNextUrl(nextRaw[0])
        : null;

  // If Vercel provided a `next` URL, redirect back to Vercel to close the popup
  // and finalize the installation flow.
  if (next) {
    redirect(next);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="w-full max-w-xl px-6 py-16 text-center text-zinc-900 dark:text-zinc-50">
        <h1 className="text-3xl font-semibold tracking-tight">Connected</h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          Setup completed. You can now return to Vercel to finish the installation.
        </p>
        <div className="mt-8">
          <Link
            className="inline-flex h-11 items-center justify-center rounded-full border border-black/10 px-5 text-sm font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            href="/"
          >
            Back home
          </Link>
        </div>
      </main>
    </div>
  );
}


