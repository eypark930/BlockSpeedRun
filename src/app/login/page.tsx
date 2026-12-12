/* eslint-disable @next/next/no-img-element -- pixel-art icon */
import type { Metadata } from "next";
import { enabledSocialProviders } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <div className="stack-lg" style={{ maxWidth: "26rem", margin: "2rem auto 0" }}>
      <div className="stack-sm" style={{ justifyItems: "center", textAlign: "center" }}>
        <span className="slot slot-md"><img src="/sprites/grass_block.png" alt="" /></span>
        <h1>Log in to BlockSpeedRun</h1>
        <p className="muted">Submit runs, follow players and chase world records.</p>
      </div>
      <div className="panel">
        <LoginForm socialProviders={enabledSocialProviders} />
      </div>
    </div>
  );
}
