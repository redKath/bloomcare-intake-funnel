import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, Stethoscope } from "lucide-react";
import { formatUsd, getActivePreset } from "@/config";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function buildIntakeHref(
  searchParams: Record<string, string | string[] | undefined>,
  planId?: string,
): string {
  const qs = new URLSearchParams();
  if (planId) qs.set("plan", planId);

  // Preserve campaign attribution params when routing from WordPress or ad landing pages into the intake funnel.
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"]) {
    const val = searchParams[key];
    if (typeof val === "string" && val.trim()) {
      qs.set(key, val.trim());
    }
  }

  const query = qs.toString();
  return query ? `/intake?${query}` : "/intake";
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const preset = getActivePreset();
  const resolvedParams = await searchParams;

  return (
    <div>
      <section className="border-b border-slate-200 bg-gradient-to-b from-teal-50/70 to-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wide text-teal-800">
            <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
            {preset.hero.eyebrow}
          </p>

          <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            {preset.hero.headline}
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            {preset.hero.subheadline}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href={buildIntakeHref(resolvedParams)}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-6 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-800 transition-colors"
            >
              {preset.hero.primaryCta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="#plans"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-base font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Compare Plans
            </Link>
          </div>

          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {preset.hero.trustPoints.map((point) => (
              <li key={point} className="flex items-center gap-2 text-sm text-slate-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="plans" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Transparent self-pay care plans
          </h2>
          <p className="mt-2 text-slate-600">
            Select a visit type to begin your intake. Payment is collected securely via Stripe Checkout after review.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {preset.plans.map((plan) => (
            <article
              key={plan.id}
              className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${
                plan.badge ? "border-teal-600 ring-1 ring-teal-600" : "border-slate-200"
              }`}
            >
              {plan.badge && (
                <span className="absolute -top-3 right-5 rounded-full bg-teal-700 px-3 py-0.5 text-xs font-semibold text-white">
                  {plan.badge}
                </span>
              )}

              <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{plan.tagline}</p>

              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="text-3xl font-bold text-slate-900">{formatUsd(plan.priceCents)}</span>
                <span className="text-sm text-slate-500">/ {plan.intervalLabel}</span>
              </div>

              <ul className="mt-6 flex-1 space-y-2.5 text-sm text-slate-700">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={buildIntakeHref(resolvedParams, plan.id)}
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors"
              >
                Choose {plan.name}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section id="clinicians" className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Your care team
            </h2>
            <p className="mt-2 text-slate-600">
              Licensed clinicians review every intake form before confirming your care plan.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {preset.providers.map((provider) => (
              <div key={provider.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800">
                  {provider.initials}
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">
                  {provider.name}, {provider.credentials}
                </h3>
                <p className="mt-1 text-sm text-teal-800">{provider.specialty}</p>
                <p className="mt-2 text-xs text-slate-500">Licensed in: {provider.states}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex items-center gap-2 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>Checkout sessions are processed on Stripe-hosted pages; no card data touches this server.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
