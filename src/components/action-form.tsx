"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/actions";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  submitLabel: string;
  successMessage?: string;
  /** Clear the inputs after a successful submit (e.g. comment boxes). */
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  className?: string;
};

/** Wraps a server action in a form with pending, error and success states. */
export function ActionForm({ action, children, submitLabel, successMessage, resetOnSuccess, onSuccess, className }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state?.ok) return;
    if (resetOnSuccess) formRef.current?.reset();
    onSuccess?.();
  }, [state, resetOnSuccess, onSuccess]);

  return (
    <form ref={formRef} action={formAction} className={className ?? "stack"}>
      {children}
      {state?.error && <p role="alert" className="notice notice-danger">{state.error}</p>}
      {state?.ok && successMessage && <p role="status" className="success">{successMessage}</p>}
      <SubmitButton label={submitLabel} />
    </form>
  );
}

export function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending} style={{ justifySelf: "start" }}>
      {pending ? "Working…" : label}
    </button>
  );
}

/** A submit button that asks before running a destructive action. */
export function ConfirmButton({ label, confirm: message }: { label: string; confirm: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="btn-danger btn-sm"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {label}
    </button>
  );
}
