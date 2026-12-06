"use client";

import { useActionState } from "react";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { loginAction } from "@/app/admin/actions";

export default function LoginForm({ businessName }: { businessName: string }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-stone-100 px-4">
      <form action={action} className="card w-full max-w-sm space-y-5 p-7">
        <div className="flex size-11 items-center justify-center rounded-xl bg-brand-700 text-white">
          <LockKeyhole className="size-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Owner dashboard</h1>
          <p className="mt-1 text-sm text-stone-500">{businessName}</p>
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" className="field" autoComplete="current-password" required autoFocus />
        </div>
        {state?.error && <p className="text-sm text-rose-700" role="alert">{state.error}</p>}
        <button className="btn-primary w-full" disabled={pending}>
          {pending && <LoaderCircle className="size-4 animate-spin" />}
          Log in
        </button>
      </form>
    </main>
  );
}
