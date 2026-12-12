import type { Metadata } from "next";
import { enabledSocialProviders } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Login" };

export default function LoginPage() {
  return (
    <div className="stack" style={{ maxWidth: "24rem" }}>
      <h1>Log in to BlockSpeedRun</h1>
      <LoginForm socialProviders={enabledSocialProviders} />
    </div>
  );
}
