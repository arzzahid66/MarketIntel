import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { Panel } from "@/components/ui/Panel";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 py-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Forgot password</h1>
        <p className="mt-1 text-small text-muted">
          Enter the email you signed up with. If an account exists for that email, a
          password reset will be arranged. Automated reset email is not available yet —
          resets are currently handled with help from support. Remembered it?{" "}
          <Link href="/login">Log in</Link>
        </p>
      </div>
      <Panel className="p-4">
        <ForgotPasswordForm />
      </Panel>
    </div>
  );
}
