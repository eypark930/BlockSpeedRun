"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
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
  /** Lets inputs elsewhere on the page join the form with their form="…" attribute. */
  id?: string;
};

/** Wraps a server action in a form with pending, error and success states. */
export function ActionForm({ action, children, submitLabel, successMessage, resetOnSuccess, onSuccess, className, id }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  // Submitting through a transition (rather than <form action>) stops React from clearing the
  // inputs when the server sends back an error, so people can fix one field instead of retyping.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  useEffect(() => {
    if (!state?.ok) return;
    if (resetOnSuccess) formRef.current?.reset();
    onSuccess?.();
  }, [state, resetOnSuccess, onSuccess]);

  return (
    <form ref={formRef} id={id} onSubmit={onSubmit} className={className ?? "stack"}>
      {children}
      {state?.error && <p role="alert" className="notice notice-danger">{state.error}</p>}
      {state?.ok && successMessage && <p role="status" className="success">{successMessage}</p>}
      <SubmitButton label={submitLabel} pending={pending} />
    </form>
  );
}

export function SubmitButton({ label, pending }: { label: string; pending: boolean }) {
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
