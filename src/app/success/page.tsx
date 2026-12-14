import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { formatUsd, getActivePreset, getPlanById } from "@/config";

export const metadata: Metadata = {
  title: "Intake Confirmed",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SuccessPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const preset = getActivePreset();

  const sessionId = typeof params.session_id === "string" ? params.session_id : "unknown";
  const intakeId = typeof params.intake_id === "string" ? params.intake_id : "unknown";
  const planId = typeof params.plan === "string" ? params.plan : "";
  const isSimulated = params.simulated === "1";
  const plan = getPlanById(planId);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 text-teal-700">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">
          {isSimulated ? "Demo Checkout Completed" : "Payment Received — Intake Confirmed"}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {isSimulated
            ? "STRIPE_SECRET_KEY is not set in this environment, so Checkout ran in Simulated Mode. Add a Stripe Test key in .env.local to redirect to Stripe-hosted Checkout."
            : `Your ${preset.brand.shortName} intake has been received. Stripe will deliver a signed webhook event to sync your contact to GoHighLevel.`}
        </p>

        <dl className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Mode</dt>
            <dd className="font-semibold text-slate-900">
              {isSimulated ? "Simulated Demo" : "Stripe Test Mode"}
            </dd>
          </div>
          {plan && (
            <div className="flex justify-between py-3">
              <dt className="text-slate-500">Care Plan</dt>
              <dd className="font-semibold text-slate-900">
                {plan.name} ({formatUsd(plan.priceCents)})
              </dd>
            </div>
          )}
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Intake ID</dt>
            <dd className="font-mono text-xs text-slate-800">{intakeId}</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Stripe Session</dt>
            <dd className="font-mono text-xs text-slate-800 truncate max-w-[260px]">{sessionId}</dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/inspector"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
          >
            Inspect Webhook & CRM Sync
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
