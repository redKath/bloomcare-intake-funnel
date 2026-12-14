import type { Metadata } from "next";
import { getActivePreset } from "@/config";

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export function buildBaseMetadata(): Metadata {
  const preset = getActivePreset();
  const siteUrl = getSiteUrl();

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: `${preset.brand.name} — ${preset.brand.tagline}`,
      template: `%s | ${preset.brand.name}`,
    },
    description: preset.brand.description,
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      url: siteUrl,
      siteName: preset.brand.name,
      title: `${preset.brand.name} — ${preset.brand.tagline}`,
      description: preset.brand.description,
    },
    twitter: {
      card: "summary_large_image",
      title: `${preset.brand.name} — ${preset.brand.tagline}`,
      description: preset.brand.description,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export function buildOrganizationJsonLd() {
  const preset = getActivePreset();
  const siteUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@type": preset.schemaType,
    name: preset.brand.name,
    url: siteUrl,
    description: preset.brand.description,
    email: preset.brand.supportEmail,
    telephone: preset.brand.supportPhone,
    areaServed: preset.brand.serviceArea,
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: `${preset.brand.shortName} Care Plans`,
      itemListElement: preset.plans.map((plan) => ({
        "@type": "Offer",
        name: plan.name,
        description: plan.tagline,
        price: (plan.priceCents / 100).toFixed(2),
        priceCurrency: plan.currency.toUpperCase(),
        url: `${siteUrl}/intake?plan=${encodeURIComponent(plan.id)}`,
      })),
    },
  };
}
