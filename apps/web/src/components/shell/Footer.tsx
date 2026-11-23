import Link from "next/link";

import { Disclaimer } from "@/components/shell/Disclaimer";

const PRODUCT = [
  { href: "/", label: "Dashboard" },
  { href: "/markets", label: "Markets" },
  { href: "/analyst", label: "AI analyst" },
  { href: "/chat", label: "Chat" },
  { href: "/pricing", label: "Pricing" },
];

const LEGAL = [
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/privacy", label: "Privacy" },
];

export function Footer({ apiVersion }: { apiVersion?: string }) {
  return (
    <footer className="mt-12 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <p className="font-semibold tracking-tight">
              Market<span className="text-action">Intel</span>
            </p>
            <p className="mt-1 text-small text-muted">
              Explainable market intelligence for the Big 7 and beyond.
            </p>
          </div>
          <nav aria-label="Product">
            <p className="text-small font-medium">Product</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {PRODUCT.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-small text-muted no-underline hover:text-ink">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Legal">
            <p className="text-small font-medium">Legal</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {LEGAL.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-small text-muted no-underline hover:text-ink">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-small text-muted">
              Data sources: Finnhub, Yahoo Finance, Twelve Data. Market data may be delayed.
            </p>
          </nav>
        </div>
        <Disclaimer />
        <div className="flex flex-wrap items-center gap-4 text-small text-muted">
          <span>© {new Date().getFullYear()} MarketIntel</span>
          {apiVersion && <span className="ml-auto tnum">API v{apiVersion}</span>}
        </div>
      </div>
    </footer>
  );
}
