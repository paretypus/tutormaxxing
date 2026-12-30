"use client";

import { useActionState, useState } from "react";
import { loginAction } from "@/app/(auth)/actions";
import type { LoginState } from "@/app/(auth)/login-state";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(loginAction, {});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} noValidate className="login-panel">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      {state.error ? (
        <p id="login-error" role="alert" className="login-alert">
          {state.error}
        </p>
      ) : null}

      <div className="login-field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby={state.error ? "login-error" : undefined}
        />
      </div>

      <div className="login-field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby={state.error ? "login-error" : undefined}
        />
      </div>

      <button type="submit" disabled={isPending}>
        {isPending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
