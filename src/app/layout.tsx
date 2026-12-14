import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getActivePreset } from "@/config";
import { buildBaseMetadata, buildOrganizationJsonLd } from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = buildBaseMetadata();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const preset = getActivePreset();
  const jsonLd = buildOrganizationJsonLd();

  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-900">
          {preset.brand.complianceNotice}
        </div>

        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{preset.brand.name}</span>
            </Link>

            <nav aria-label="Primary" className="flex items-center gap-3 sm:gap-5 text-sm">
              <Link href="/#plans" className="text-slate-600 hover:text-slate-900">
                Care Plans
              </Link>
              <Link href="/#clinicians" className="hidden sm:inline text-slate-600 hover:text-slate-900">
                Clinicians
              </Link>
              <Link href="/inspector" className="text-slate-600 hover:text-slate-900">
                Webhook Inspector
              </Link>
              <Link
                href="/intake"
                className="rounded-lg bg-teal-700 px-3.5 py-2 font-medium text-white hover:bg-teal-800 transition-colors"
              >
                {preset.hero.primaryCta}
              </Link>
            </nav>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-slate-200 bg-white py-8 text-sm text-slate-500">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>
              {preset.brand.name} · {preset.brand.serviceArea}
            </p>
            <p>
              Support: <a href={`mailto:${preset.brand.supportEmail}`} className="underline hover:text-slate-800">{preset.brand.supportEmail}</a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
