"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Sparkles } from "lucide-react";
import type { FunnelPreset } from "@/config/types";
import {
  IntakeSubmissionSchema,
  US_STATES,
  type IntakeSubmission,
  type UtmParams,
} from "@/lib/intake-schema";

interface IntakeWizardProps {
  preset: FunnelPreset;
  initialPlanId: string;
  utm: UtmParams;
  wasCanceled: boolean;
}

const STEPS = [
  { id: 1, label: "Care Plan & Goal" },
  { id: 2, label: "Patient Info" },
  { id: 3, label: "Review & Checkout" },
] as const;

function formatPrice(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

type SubmitState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "error"; message: string };

export function IntakeWizard({
  preset,
  initialPlanId,
  utm,
  wasCanceled,
}: IntakeWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [demoIndex, setDemoIndex] = useState(0);
  const [submitState, setSubmitState] = useState<SubmitState>({ status: "idle" });

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    setValue,
    formState: { errors },
  } = useForm<IntakeSubmission>({
    resolver: zodResolver(IntakeSubmissionSchema),
    mode: "onTouched",
    defaultValues: {
      planId: initialPlanId,
      primaryGoal: preset.goalOptions[0],
      preferredVisit: "async",
      preferredProviderId: "",
      fullName: "",
      email: "",
      phone: "",
      state: "CA",
      dateOfBirth: "",
      utm,
    },
  });

  const values = watch();
  const selectedPlan = preset.plans.find((p) => p.id === values.planId) ?? preset.plans[0];
  const selectedProvider = preset.providers.find((p) => p.id === values.preferredProviderId);

  function fillDemoPatient() {
    const sample = preset.demoPatients[demoIndex % preset.demoPatients.length];
    setDemoIndex((i) => i + 1);
    setValue("fullName", sample.fullName, { shouldValidate: true });
    setValue("email", sample.email, { shouldValidate: true });
    setValue("phone", sample.phone, { shouldValidate: true });
    setValue("state", sample.state as IntakeSubmission["state"], { shouldValidate: true });
    setValue("dateOfBirth", sample.dateOfBirth, { shouldValidate: true });
    setValue("primaryGoal", sample.primaryGoal, { shouldValidate: true });
    setValue("preferredVisit", sample.preferredVisit, { shouldValidate: true });
  }

  async function goToNextStep() {
    setSubmitState({ status: "idle" });
    if (step === 1) {
      const ok = await trigger(["planId", "primaryGoal", "preferredVisit"]);
      if (ok) setStep(2);
      return;
    }
    if (step === 2) {
      const ok = await trigger(["fullName", "email", "phone", "state", "dateOfBirth"]);
      if (ok) setStep(3);
    }
  }

  async function onSubmit(data: IntakeSubmission) {
    setSubmitState({ status: "submitting" });

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, utm }),
      });

      const body = (await res.json()) as {
        checkoutUrl?: string;
        error?: string;
      };

      if (!res.ok || !body.checkoutUrl) {
        setSubmitState({
          status: "error",
          message: body.error ?? "Unable to create checkout session.",
        });
        return;
      }

      window.location.assign(body.checkoutUrl);
    } catch (err) {
      if (err instanceof TypeError || err instanceof SyntaxError) {
        setSubmitState({
          status: "error",
          message: "Network error while contacting checkout API. Please retry.",
        });
        return;
      }
      throw err;
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      {wasCanceled && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          Stripe Checkout was canceled. Your intake selections are still here — update anything or try again when ready.
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <ol className="flex items-center gap-2 sm:gap-4" aria-label="Intake progress">
          {STEPS.map((s) => {
            const active = s.id === step;
            const complete = s.id < step;
            return (
              <li key={s.id} className="flex items-center gap-2 text-sm">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    complete
                      ? "bg-teal-700 text-white"
                      : active
                        ? "border-2 border-teal-700 bg-teal-50 text-teal-800"
                        : "border border-slate-300 bg-white text-slate-500"
                  }`}
                >
                  {complete ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : s.id}
                </span>
                <span className={active ? "font-semibold text-slate-900" : "hidden sm:inline text-slate-500"}>
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>

        <button
          type="button"
          onClick={fillDemoPatient}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Fill Demo Patient
        </button>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">1. Choose your care plan</h2>
              <p className="mt-1 text-sm text-slate-600">
                Prices are verified on the server before creating your Stripe Checkout session.
              </p>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-slate-700">Select plan</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {preset.plans.map((plan) => {
                  const checked = values.planId === plan.id;
                  return (
                    <label
                      key={plan.id}
                      className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                        checked
                          ? "border-teal-700 bg-teal-50/50 ring-1 ring-teal-700"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="radio"
                        value={plan.id}
                        {...register("planId")}
                        className="sr-only"
                      />
                      <div className="font-semibold text-slate-900">{plan.name}</div>
                      <div className="mt-1 text-lg font-bold text-teal-800">
                        {formatPrice(plan.priceCents)}
                      </div>
                      <div className="text-xs text-slate-500">{plan.intervalLabel}</div>
                    </label>
                  );
                })}
              </div>
              {errors.planId && <p className="text-xs text-red-600">{errors.planId.message}</p>}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="primaryGoal" className="block text-sm font-medium text-slate-700">
                  Primary care goal
                </label>
                <select
                  id="primaryGoal"
                  {...register("primaryGoal")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {preset.goalOptions.map((goal) => (
                    <option key={goal} value={goal}>
                      {goal}
                    </option>
                  ))}
                </select>
                {errors.primaryGoal && (
                  <p className="mt-1 text-xs text-red-600">{errors.primaryGoal.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="preferredVisit" className="block text-sm font-medium text-slate-700">
                  Preferred visit format
                </label>
                <select
                  id="preferredVisit"
                  {...register("preferredVisit")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  <option value="async">Async chart review (same day)</option>
                  <option value="video">Live 1-on-1 video consult</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="preferredProviderId" className="block text-sm font-medium text-slate-700">
                Preferred clinician (optional)
              </label>
              <select
                id="preferredProviderId"
                {...register("preferredProviderId")}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="">First available licensed clinician</option>
                {preset.providers.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name}, {provider.credentials} — {provider.specialty}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">2. Patient contact details</h2>
              <p className="mt-1 text-sm text-slate-600">
                Use synthetic demo data or click <strong>Fill Demo Patient</strong> above. Patients must be 18+.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">
                  Full name
                </label>
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Maloi Ricalde"
                  {...register("fullName")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {errors.fullName && <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>}
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="maloi.demo@example.com"
                  {...register("email")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
                  Mobile phone
                </label>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="555-014-2024"
                  {...register("phone")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
              </div>

              <div>
                <label htmlFor="state" className="block text-sm font-medium text-slate-700">
                  State of residence
                </label>
                <select
                  id="state"
                  {...register("state")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {US_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {errors.state && <p className="mt-1 text-xs text-red-600">{errors.state.message}</p>}
              </div>

              <div>
                <label htmlFor="dateOfBirth" className="block text-sm font-medium text-slate-700">
                  Date of birth (18+)
                </label>
                <input
                  id="dateOfBirth"
                  type="date"
                  {...register("dateOfBirth")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {errors.dateOfBirth && (
                  <p className="mt-1 text-xs text-red-600">{errors.dateOfBirth.message}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">3. Review & proceed to Stripe</h2>
              <p className="mt-1 text-sm text-slate-600">
                Confirm your details below. Completing payment triggers our verified webhook to sync your contact to GoHighLevel.
              </p>
            </div>

            <dl className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm">
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Care Plan</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedPlan.name} ({formatPrice(selectedPlan.priceCents)} / {selectedPlan.intervalLabel})
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Care Goal & Format</dt>
                <dd className="text-slate-900">
                  {values.primaryGoal} ({values.preferredVisit})
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Clinician</dt>
                <dd className="text-slate-900">
                  {selectedProvider ? `${selectedProvider.name}, ${selectedProvider.credentials}` : "First available"}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Patient</dt>
                <dd className="text-slate-900">
                  {values.fullName} · {values.email} ({values.state})
                </dd>
              </div>
              {(utm.utm_source || utm.utm_campaign) && (
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500">Attribution</dt>
                  <dd className="font-mono text-xs text-slate-700">
                    {[utm.utm_source, utm.utm_medium, utm.utm_campaign].filter(Boolean).join(" / ")}
                  </dd>
                </div>
              )}
            </dl>

            <div className="space-y-3">
              <label className="flex items-start gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  {...register("nonPhiAcknowledged")}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span>I confirm this is synthetic demo data and contains no real Protected Health Information (PHI).</span>
              </label>
              {errors.nonPhiAcknowledged && (
                <p className="text-xs text-red-600">{errors.nonPhiAcknowledged.message}</p>
              )}

              <label className="flex items-start gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  {...register("telehealthConsent")}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span>I accept the {preset.brand.shortName} telehealth consultation and Stripe payment terms.</span>
              </label>
              {errors.telehealthConsent && (
                <p className="text-xs text-red-600">{errors.telehealthConsent.message}</p>
              )}
            </div>
          </div>
        )}

        {submitState.status === "error" && (
          <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {submitState.message}
          </div>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          ) : (
            <span className="text-xs text-slate-500">Step 1 of 3</span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={goToNextStep}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              Continue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitState.status === "submitting"}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              {submitState.status === "submitting" ? "Redirecting to Stripe..." : "Continue to Stripe Checkout"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
