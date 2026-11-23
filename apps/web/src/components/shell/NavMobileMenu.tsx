"use client";

import Link from "next/link";
import { useState } from "react";

export function NavMobileMenu({
  links,
  isLoggedIn,
}: {
  links: Array<{ href: string; label: string }>;
  isLoggedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sm:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center rounded-[var(--radius-ui)] border border-line px-3 text-small text-ink"
      >
        {open ? "Close" : "Menu"}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-14 border-b border-line bg-surface px-4 py-3">
          <ul className="flex flex-col gap-1">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block py-2 text-body text-ink no-underline hover:text-action"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            {!isLoggedIn && (
              <>
                <li>
                  <Link href="/login" onClick={() => setOpen(false)} className="block py-2 text-body text-ink no-underline">
                    Log in
                  </Link>
                </li>
                <li>
                  <Link href="/signup" onClick={() => setOpen(false)} className="block py-2 text-body font-medium text-ink no-underline">
                    Sign up
                  </Link>
                </li>
              </>
            )}
            {isLoggedIn && (
              <li>
                <Link href="/dashboard" onClick={() => setOpen(false)} className="block py-2 text-body text-ink no-underline">
                  My dashboard
                </Link>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
