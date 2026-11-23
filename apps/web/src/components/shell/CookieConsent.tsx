"use client";

/**
 * Cookie consent, stored in a cookie - not localStorage, which this codebase
 * reserves against (session state lives in httpOnly cookies, and consent is
 * not session state but a cookie preference belongs in a cookie too).
 * Read via useSyncExternalStore so there is no setState-in-effect and no
 * hydration flash: the server snapshot is "not decided", the client snapshot
 * is the actual cookie.
 */

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

const KEY = "mip_cookie_consent";

function readConsent(): string {
  if (typeof document === "undefined") return "accepted";
  const match = document.cookie.match(new RegExp(`(?:^|; )${KEY}=([^;]*)`));
  return match ? decodeURIComponent(match[1] ?? "") : "";
}

function subscribe(): () => void {
  return () => {};
}

export function CookieConsent() {
  const stored = useSyncExternalStore(subscribe, readConsent, () => "accepted");
  const [dismissed, setDismissed] = useState<string | null>(null);
  const decided = dismissed ?? (stored || null);

  function choose(value: string) {
    document.cookie = `${KEY}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
    setDismissed(value);
  }

  if (decided) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
        <p className="text-small text-muted">
          We use essential cookies to keep you signed in and remember your theme. We do not
          sell personal data. See our <Link href="/legal/privacy">Privacy Policy</Link> for
          details.
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose("declined")}
            className="inline-flex h-8 items-center rounded-[var(--radius-ui)] border border-line px-3 text-small text-ink"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="inline-flex h-8 items-center rounded-[var(--radius-ui)] border border-action bg-action px-3 text-small font-medium text-white"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
