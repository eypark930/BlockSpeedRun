import type { Metadata } from "next";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The address holds the reset token: pages opened from here learn only which site they came from.
  referrer: "strict-origin",
};

export default function ResetPasswordPage() {
  return (
    <div className="stack-lg auth-page">
      <h1>Choose a new password</h1>
      <div className="panel">
        <ResetPasswordForm />
      </div>
    </div>
  );
}
