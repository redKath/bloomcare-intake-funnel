# BloomCare — Config-Driven Intake, Stripe Checkout & GoHighLevel Funnel

A full-stack, reusable patient intake and payment funnel built with **Next.js (Node.js on Vercel)**, **Stripe Checkout + verified webhooks**, **GoHighLevel (GHL) v2 CRM sync**, **Technical SEO**, and a drop-in **WordPress shortcode bridge**.

> **Demo Notice:** Ships with synthetic placeholder data (do not enter real PHI). All brand copy, clinicians, plans, and sample records live in a single swappable preset file (`src/config/presets/telehealth.ts`).

## Architecture

```text
[WordPress Landing Page] --(UTM params via wp-embed/)--> [Next.js Intake Wizard (/intake)]
                                                                  |
                                                         POST /api/checkout
                                                       (server-resolved price)
                                                                  v
[Webhook & CRM Inspector (/inspector)]                  [Stripe Checkout]
                 ^                                                |
                 |                                    signed webhook event
        [Event Store + GHL v2 Adapter] <--- POST /api/webhooks/stripe (raw body HMAC + idempotency)
```

## Key Features

- **Server-Verified Stripe Checkout (`src/app/api/checkout/route.ts`):** Supports one-time visits (`mode: "payment"`) and recurring plans (`mode: "subscription"`). Resolves pricing strictly on the server from `planId` and attaches `intakeId` + UTM attribution to Stripe `metadata`.
- **Signed & Idempotent Webhooks (`src/app/api/webhooks/stripe/route.ts`):** Verifies `stripe-signature` on the raw request body (`request.text()`), deduplicates retries by `event.id`, syncs `checkout.session.completed` and `checkout.session.async_payment_failed`, and returns `500` on downstream CRM errors so Stripe retries automatically.
- **GoHighLevel v2 Adapter (`src/lib/ghl-adapter.ts`):** Upserts contacts (`POST /contacts/upsert`), applies stage tags, and creates pipeline opportunities (`POST /opportunities/`). Runs in **Mock Mode** with full JSON payload previews on `/inspector` when `GHL_API_KEY` is blank.
- **Technical SEO (`src/lib/seo.ts`, `robots.ts`, `sitemap.ts`):** Dynamic `MedicalBusiness` + `OfferCatalog` JSON-LD, canonical URLs, OpenGraph tags, XML sitemap, and `noindex` on `/success` and `/inspector`.
- **WordPress Bridge (`wp-embed/bloomcare-funnel.php`):** Lightweight WordPress plugin adding `[bloomcare_intake_cta]` and `[bloomcare_intake_embed]` shortcodes with sanitized UTM pass-through.

## Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open:
- `http://localhost:3000` — SEO landing page & care plans
- `http://localhost:3000/intake` — 3-step intake wizard (includes 1-click **Fill Demo Patient**)
- `http://localhost:3000/inspector` — Live Stripe webhook & GoHighLevel CRM simulator/inspector

### Testing Real Stripe Webhooks Locally

1. Add your Stripe Test Mode keys (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) to `.env.local`.
2. Forward test events with the Stripe CLI:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

3. Complete a test checkout on `/intake` using Stripe test card `4242 4242 4242 4242` and inspect the delivered event on `/inspector`.

## Reusing for Another Client or Industry

1. Copy `src/config/presets/telehealth.ts` to a new file (e.g., `src/config/presets/legal.ts`).
2. Register it in `src/config/index.ts`.
3. Set `NEXT_PUBLIC_ACTIVE_PRESET=legal` in `.env.local` or Vercel Environment Variables.

## Staging-First Workflow

1. Create a feature branch off `staging` (`git checkout -b feat/intake-copy`).
2. Open a PR into `staging` — GitHub Actions runs `npm run verify` + `npm run build`, and Vercel creates an isolated Preview URL using Stripe Test Mode keys.
3. Verify the funnel and Stripe test webhook on the Vercel Preview URL.
4. Open a PR from `staging` to `main` for production release.

## Verification Commands

```bash
npm run verify   # Runs preset, checkout schema, webhook idempotency, and TypeScript checks
npm run build    # Verifies full Next.js production build
```
