/**
 * Password-reset stub.
 *
 * There is no reset endpoint in the FastAPI service yet, so this route does
 * NOT send email and does NOT pretend it did. It returns the standard neutral
 * "if an account exists" wording plus the honest next step: resets are
 * currently arranged manually via support until the backend endpoint lands.
 */
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = body?.email?.trim() ?? "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { message: "Enter a valid email address." },
      { status: 400 },
    );
  }
  return NextResponse.json({
    message:
      "If an account exists for that email, a password reset will be arranged for it. Automated reset email is not available yet, so if you need urgent access please contact support and we will help you regain access.",
  });
}
