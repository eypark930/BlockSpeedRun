import type { Metadata } from "next";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="stack-lg auth-page">
      <div className="stack-sm">
        <h1>Forgot your password?</h1>
        <p className="muted">Enter the email you signed up with and we&rsquo;ll send you a link to choose a new password.</p>
      </div>
      <div className="panel">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
