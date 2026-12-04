"use client";

import { useActionState } from "react";
import { Alert } from "./ui";
import type { FormState } from "@/app/actions";

export function ActionForm({
  action, children, submit, className = "space-y-4",
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submit: string;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, {} as FormState);
  return (
    <form action={run} className={className}>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert kind="ok">{state.ok}</Alert>}
      {children}
      <button className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? "Please wait…" : submit}
      </button>
    </form>
  );
}
