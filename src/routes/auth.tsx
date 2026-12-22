import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import logo from "@/assets/ocg-logo.svg";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Sign in — Owens Consulting Group, LLC" },
      { name: "description", content: "Sign in to manage the course registration forms." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/backend", replace: true });
    });
  }, [navigate]);

  async function handleGoogleSignIn() {
    setBusy(true);
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth`,
      extraParams: { prompt: "select_account" },
    });
    if (result.redirected) return;
    if (result.error) {
      setError("Sign-in didn't go through. Please try again.");
      setBusy(false);
      return;
    }
    void navigate({ to: "/backend", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-5 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm md:p-10">
        <img src={logo} alt="Owens Consulting Group logo" className="mx-auto h-20 w-20" />
        <h1 className="mt-6 font-serif text-3xl font-semibold text-primary">Backend sign-in</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Sign in with the Owens Consulting Group Google account to manage the course
          registration forms. No password is needed.
        </p>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={busy}
          className="mt-8 inline-flex w-full items-center justify-center gap-[10px] rounded-md border border-[#747775] bg-white px-3 py-2.5 text-sm font-medium leading-5 text-[#1F1F1F] transition-colors hover:bg-[#f8f8f8] disabled:opacity-60"
        >
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
          </svg>
          {busy ? "Signing in…" : "Sign in with Google"}
        </button>
        {error && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        )}
        <Link to="/" className="mt-8 inline-block text-sm text-muted-foreground hover:text-primary hover:underline">
          Back to the website
        </Link>
      </div>
    </div>
  );
}
