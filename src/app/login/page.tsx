import { redirect } from "next/navigation";

import { auth, signIn } from "@/lib/auth";

interface Props {
  searchParams: Promise<{ verify?: string; next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: Props) {
  const session = await auth();
  if (session?.user?.id) redirect("/");

  const params = await searchParams;
  const verifySent = params.verify === "1";

  async function action(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "").trim();
    if (!email) return;
    await signIn("nodemailer", {
      email,
      redirectTo: params.next ?? "/",
    });
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-lg border bg-surface p-8 shadow-sm">
        <h1 className="text-xl font-semibold">Sign in to OpenClaw WebUI</h1>
        <p className="mt-1 text-sm text-muted">
          We&apos;ll email you a one-time login link.
        </p>

        {verifySent ? (
          <div className="mt-6 rounded-md border border-accent/40 bg-accent/10 p-3 text-sm">
            Check your email (or the server console in dev) for the magic link.
          </div>
        ) : null}

        {params.error ? (
          <div className="mt-6 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
            {decodeURIComponent(params.error)}
          </div>
        ) : null}

        <form action={action} className="mt-6 space-y-3">
          <label className="block text-sm font-medium" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoFocus
            placeholder="you@example.com"
            className="h-10 w-full rounded-md border bg-background px-3 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            type="submit"
            className="h-10 w-full rounded-md bg-accent text-accent-foreground hover:brightness-110"
          >
            Send magic link
          </button>
        </form>

        <p className="mt-6 text-xs text-muted">
          Dev mode: if no SMTP is configured, the magic link is printed to your
          terminal.
        </p>
      </div>
    </main>
  );
}
