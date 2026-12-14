import { NextResponse } from "next/server";
import Stripe from "stripe";
import { readEnv } from "@/lib/env";
import { GhlSyncError } from "@/lib/ghl-adapter";
import { logEvent } from "@/lib/logger";
import { createStripeClient, isStripeConfigured } from "@/lib/stripe";
import {
  normalizeStripeEvent,
  processNormalizedEvent,
} from "@/lib/webhook-processor";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const env = readEnv();
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET ?? "";
  if (!isStripeConfigured(env.STRIPE_SECRET_KEY) || !webhookSecret || webhookSecret.includes("replace_me")) {
    logEvent("warn", "webhook.unconfigured");
    return NextResponse.json(
      { error: "Stripe webhook secret is not configured on this server." },
      { status: 503 },
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const rawBody = await request.text();
  let stripeEvent: Stripe.Event;

  try {
    const stripe = createStripeClient(env.STRIPE_SECRET_KEY);
    stripeEvent = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    if (err instanceof Stripe.errors.StripeSignatureVerificationError) {
      logEvent("warn", "webhook.signature_failed", { message: err.message });
      return NextResponse.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
    }
    throw err;
  }

  const normalized = normalizeStripeEvent(stripeEvent);
  if (!normalized) {
    logEvent("info", "webhook.event_ignored", {
      stripeEventId: stripeEvent.id,
      type: stripeEvent.type,
    });
    return NextResponse.json({ received: true, ignored: true });
  }

  try {
    const record = await processNormalizedEvent(normalized);
    return NextResponse.json({
      received: true,
      status: record.status,
      stripeEventId: record.stripeEventId,
      ghlContactId: record.ghlContactId,
    });
  } catch (err) {
    if (err instanceof GhlSyncError) {
      return NextResponse.json({ error: "Downstream CRM sync failed." }, { status: 500 });
    }
    throw err;
  }
}
