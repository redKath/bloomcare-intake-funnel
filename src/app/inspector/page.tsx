import type { Metadata } from "next";
import { InspectorPanel } from "@/components/InspectorPanel";

export const metadata: Metadata = {
  title: "Webhook & CRM Inspector",
  robots: { index: false, follow: false },
};

export default function InspectorPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Stripe Webhook & GoHighLevel CRM Inspector
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Inspect live Stripe webhook deliveries, verify idempotency on retries, and preview GoHighLevel v2 contact and pipeline payloads.
        </p>
      </div>

      <InspectorPanel />
    </div>
  );
}
