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
          <p className="text-xs font-medium tracking-[0.18em] text-subtle">
            星尘回路
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">登录</h1>
          <p className="mt-2 text-sm text-muted">
            登录后可将高分关联到账号。不登录也能以游客身份游玩并提交成绩。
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
                使用 {p.label} 继续
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">登录功能已关闭。</p>
        )}

        <Link
          to="/"
          className="block text-center text-sm text-muted underline-offset-4 hover:text-fg hover:underline"
        >
          返回游戏
        </Link>
      </div>
    </main>
  );
}
