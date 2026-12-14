import type { Metadata } from "next";
import { getActivePreset } from "@/config";
import { IntakeWizard } from "@/components/IntakeWizard";
import type { UtmParams } from "@/lib/intake-schema";

export const metadata: Metadata = {
  title: "Online Patient Intake",
  description: "Complete your 3-step telehealth intake and proceed securely to Stripe Checkout.",
  alternates: { canonical: "/intake" },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const value = params[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function IntakePage({ searchParams }: { searchParams: SearchParams }) {
  const preset = getActivePreset();
  const params = await searchParams;

  const requestedPlan = pickParam(params, "plan");
  const initialPlanId = preset.plans.some((p) => p.id === requestedPlan)
    ? requestedPlan!
    : preset.plans[0].id;

  const utm: UtmParams = {
    utm_source: pickParam(params, "utm_source"),
    utm_medium: pickParam(params, "utm_medium"),
    utm_campaign: pickParam(params, "utm_campaign"),
    utm_content: pickParam(params, "utm_content"),
    utm_term: pickParam(params, "utm_term"),
    ref: pickParam(params, "ref"),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto mb-8 max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {preset.brand.shortName} Online Intake
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Complete these 3 quick steps to launch Stripe Checkout and route your intake to the care team.
        </p>
      </div>

      <IntakeWizard
        preset={preset}
        initialPlanId={initialPlanId}
        utm={utm}
        wasCanceled={pickParam(params, "canceled") === "1"}
      />
    </div>
  );
}
