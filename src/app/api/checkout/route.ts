import crypto from "node:crypto";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getActivePreset, getPlanById } from "@/config";
import { IntakeSubmissionSchema } from "@/lib/intake-schema";
import { logEvent } from "@/lib/logger";
import { getSiteUrl } from "@/lib/seo";
import { createStripeClient, isStripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

function buildLineItem(
  plan: NonNullable<ReturnType<typeof getPlanById>>,
): Stripe.Checkout.SessionCreateParams.LineItem {
  const configuredPriceId = plan.stripePriceIdEnv
    ? process.env[plan.stripePriceIdEnv]?.trim()
    : undefined;

  if (configuredPriceId) {
    return { price: configuredPriceId, quantity: 1 };
  }

  return {
    quantity: 1,
    price_data: {
      currency: plan.currency,
      unit_amount: plan.priceCents,
      product_data: {
        name: plan.name,
        description: plan.tagline,
      },
      ...(plan.mode === "subscription" ? { recurring: { interval: "month" } } : {}),
    },
  };
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    throw err;
  }

  const parsed = IntakeSubmissionSchema.safeParse(rawBody);
  if (!parsed.success) {
    logEvent("warn", "checkout.validation_failed", {
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
    return NextResponse.json(
      {
        error: "Please fix the highlighted intake fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const intake = parsed.data;
  const preset = getActivePreset();
  const plan = getPlanById(intake.planId);
  if (!plan) {
    return NextResponse.json({ error: "Selected care plan not found." }, { status: 400 });
  }

  const intakeId = `int_${crypto.randomUUID().slice(0, 12)}`;
  const siteUrl = getSiteUrl();

  const metadata: Record<string, string> = {
    intakeId,
    presetId: preset.id,
    planId: plan.id,
    planName: plan.name,
    patientName: intake.fullName,
    patientPhone: intake.phone,
    patientState: intake.state,
    primaryGoal: intake.primaryGoal,
    preferredVisit: intake.preferredVisit,
    preferredProviderId: intake.preferredProviderId ?? "",
    utm_source: intake.utm?.utm_source ?? "direct",
    utm_medium: intake.utm?.utm_medium ?? "",
    utm_campaign: intake.utm?.utm_campaign ?? "",
  };

  if (!isStripeConfigured()) {
    const simulatedSessionId = `cs_demo_${crypto.randomUUID().slice(0, 12)}`;
    const checkoutUrl = `${siteUrl}/success?session_id=${encodeURIComponent(
      simulatedSessionId,
    )}&plan=${encodeURIComponent(plan.id)}&intake_id=${encodeURIComponent(
      intakeId,
    )}&simulated=1`;

    logEvent("info", "checkout.simulated_session_created", {
      intakeId,
      planId: plan.id,
      simulatedSessionId,
    });

    return NextResponse.json({
      mode: "simulated",
      sessionId: simulatedSessionId,
      intakeId,
      checkoutUrl,
    });
  }

  try {
    const stripe = createStripeClient();
    const session = await stripe.checkout.sessions.create({
      mode: plan.mode,
      customer_email: intake.email,
      client_reference_id: intakeId,
      line_items: [buildLineItem(plan)],
      metadata,
      success_url: `${siteUrl}/success?session_id={CHECKOUT_SESSION_ID}&plan=${encodeURIComponent(
        plan.id,
      )}&intake_id=${encodeURIComponent(intakeId)}`,
      cancel_url: `${siteUrl}/intake?plan=${encodeURIComponent(plan.id)}&canceled=1`,
    });

    logEvent("info", "checkout.stripe_session_created", {
      intakeId,
      planId: plan.id,
      sessionId: session.id,
      billingMode: plan.mode,
    });

    return NextResponse.json({
      mode: "stripe",
      sessionId: session.id,
      intakeId,
      checkoutUrl: session.url,
    });
  } catch (err) {
    if (err instanceof Stripe.errors.StripeError) {
      logEvent("error", "checkout.stripe_error", {
        intakeId,
        planId: plan.id,
        stripeCode: err.code,
        message: err.message,
      });
      return NextResponse.json(
        { error: "Unable to start Stripe Checkout right now. Please try again." },
        { status: 502 },
      );
    }
    throw err;
  }
}
