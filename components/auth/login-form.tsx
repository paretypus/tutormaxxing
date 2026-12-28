"use client";

import { useActionState, useState } from "react";
import { loginAction } from "@/app/(auth)/actions";
import type { LoginState } from "@/app/(auth)/login-state";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(loginAction, {});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} noValidate className="space-y-5">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      {state.error ? (
        <p
          id="login-error"
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {state.error}
        </p>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-sm font-medium text-shine-charcoal">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby={state.error ? "login-error" : undefined}
          className="w-full rounded-lg border border-shine-charcoal/20 px-3 py-2.5 text-base outline-none focus:border-shine-royal focus:ring-2 focus:ring-shine-royal/20"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-sm font-medium text-shine-charcoal">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby={state.error ? "login-error" : undefined}
          className="w-full rounded-lg border border-shine-charcoal/20 px-3 py-2.5 text-base outline-none focus:border-shine-royal focus:ring-2 focus:ring-shine-royal/20"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-shine-royal px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-shine-royal-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
