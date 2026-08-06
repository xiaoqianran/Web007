import { createFileRoute, Link } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({
  component: Login,
});

function Login() {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-bg p-6 text-fg">
      <div className="w-full max-w-sm space-y-5 rounded-xl border border-border bg-surface p-6 sm:p-8">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-subtle">
            Rift Swarm
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm text-muted">
            Link high scores to your account. You can still play and submit as a
            guest without signing in.
          </p>
        </div>

        {authEnabled ? (
          <div className="space-y-2">
            {GROK_PROVIDERS.map((p) => (
              <button
                key={p.providerId}
                type="button"
                onClick={() => signIn(p.providerId, { callbackURL: "/" })}
                className="flex h-11 w-full items-center justify-center rounded-lg border border-border bg-elevated px-4 text-sm font-medium text-fg transition-colors hover:bg-bg active:scale-[0.98]"
              >
                Continue with {p.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Sign-in is disabled.</p>
        )}

        <Link
          to="/"
          className="block text-center text-sm text-muted underline-offset-4 hover:text-fg hover:underline"
        >
          Back to game
        </Link>
      </div>
    </main>
  );
}
