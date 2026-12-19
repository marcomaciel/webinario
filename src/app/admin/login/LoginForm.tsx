"use client";
import { useActionState } from "react";
import { login } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} style={{ display: "grid", gap: 12 }}>
      {state?.error && <div className="errors">{state.error}</div>}
      <label>
        E-mail
        <input name="email" type="email" required autoComplete="username" defaultValue={state?.email} key={state?.email} />
      </label>
      <label>
        Senha
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <button disabled={pending}>{pending ? "Entrando..." : "Entrar"}</button>
    </form>
  );
}
