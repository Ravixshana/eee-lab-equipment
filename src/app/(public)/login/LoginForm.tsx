"use client";

import { useActionState } from "react";
import { loginStep, type LoginState } from "@/app/actions/auth";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";

export function LoginForm({ next, linkError }: { next: string; linkError: boolean }) {
  const [state, action] = useActionState<LoginState, FormData>(loginStep, { step: "email" });

  if (state.step === "code") {
    return (
      <form action={action} className="card flex flex-col gap-4 p-5">
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="email" value={state.email ?? ""} />
        <input type="hidden" name="intent" value="verify" />

        {state.message && <Alert kind="info">{state.message}</Alert>}
        {state.error && <Alert kind="error">{state.error}</Alert>}

        <p className="text-sm leading-relaxed">
          Check <strong className="break-all">{state.email}</strong>. Open the link in the email, or type the code from
          it here. If the link opens in a different browser, use the code.
        </p>

        <div>
          <label htmlFor="token" className="label">
            Code from the email
          </label>
          <input
            id="token"
            name="token"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            required
            className="input font-mono text-lg tracking-widest"
          />
        </div>

        <SubmitButton pendingText="Checking…">Sign in</SubmitButton>
        <button
          type="submit"
          name="intent"
          value="back"
          formNoValidate
          className="btn btn-quiet"
        >
          Use a different email
        </button>
      </form>
    );
  }

  return (
    <form action={action} className="card flex flex-col gap-4 p-5">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="intent" value="send" />

      {linkError && !state.error && (
        <Alert kind="error">
          That sign-in link did not work. It may have expired or been opened in a different browser. Request a new one
          and use the code from the email.
        </Alert>
      )}
      {state.error && <Alert kind="error">{state.error}</Alert>}

      <div>
        <label htmlFor="email" className="label">
          University email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={state.email ?? ""}
          className="input"
          placeholder="name@university email"
        />
        <span className="hint">Only university email addresses are accepted. No password is needed.</span>
      </div>

      <SubmitButton pendingText="Sending…">Email me a sign-in link</SubmitButton>
    </form>
  );
}
