import Link from "next/link";
import { ActionForm } from "@/components/form";
import { AuthShell } from "@/components/auth-shell";
import { login } from "@/app/actions";
import { Alert } from "@/components/ui";
import { Suspense } from "react";

export const metadata = { title: "Sign in" };

async function LoginForm({ searchParams }: { searchParams: Promise<{ verified?: string }> }) {
  const { verified } = await searchParams;
  return (
    <AuthShell quote={<>Welcome back to <em className="text-peach">your pipeline.</em></>}>
      <p className="eyebrow"><span className="dot" />Company workspace</p>
      <h1 className="h1 mt-4">Sign in.</h1>
      <p className="mb-8 mt-2 text-sm text-muted">Pick up where you left off.</p>
      {verified === "1" && <Alert kind="ok">Your work email is verified. Sign in to continue.</Alert>}
      <ActionForm action={login} submit="Sign in →" className="space-y-5">
        <div><label className="label" htmlFor="email">Work email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
        <div><label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
      </ActionForm>
      <p className="mt-8 text-sm text-muted">New company? <Link href="/register" className="font-bold text-ink underline decoration-brand underline-offset-4">Create an account</Link></p>
    </AuthShell>
  );
}

export default function Login({ searchParams }: { searchParams: Promise<{ verified?: string }> }) {
  return <Suspense fallback={<main className="login-shell"><div className="login-card">Loading sign in…</div></main>}><LoginForm searchParams={searchParams} /></Suspense>;
}
