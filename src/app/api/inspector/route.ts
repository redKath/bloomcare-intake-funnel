import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getActivePreset } from "@/config";
import { readEnv } from "@/lib/env";
import { defaultEventStore } from "@/lib/event-store";
import { GhlSyncError, isGhlConfigured } from "@/lib/ghl-adapter";
import { isStripeConfigured } from "@/lib/stripe";
import { processNormalizedEvent } from "@/lib/webhook-processor";

export const runtime = "nodejs";

const SimulateRequestSchema = z.object({
  action: z.enum(["paid", "failed", "replay"]),
  replayEventId: z.string().optional(),
  patientIndex: z.number().int().min(0).optional(),
});

export async function GET() {
  const env = readEnv();
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET ?? "";
  return NextResponse.json({
    environment: {
      stripeMode: isStripeConfigured(env.STRIPE_SECRET_KEY) ? "stripe-test" : "simulated",
      webhookSecretConfigured: Boolean(webhookSecret && !webhookSecret.includes("replace_me")),
      ghlMode: isGhlConfigured() ? "live" : "mock",
    },
    records: defaultEventStore.listRecords(),
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    throw err;
  }

  const parsed = SimulateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Unsupported simulation action." }, { status: 400 });
  }

  const preset = getActivePreset();
  const existing = defaultEventStore.listRecords();
  const idx = (parsed.data.patientIndex ?? existing.length) % preset.demoPatients.length;
  const patient = preset.demoPatients[idx];
  const plan = preset.plans[idx % preset.plans.length];

  const eventId =
    parsed.data.action === "replay" && parsed.data.replayEventId
      ? parsed.data.replayEventId
      : `evt_demo_${crypto.randomUUID().slice(0, 12)}`;

  const eventType =
    parsed.data.action === "failed"
      ? "checkout.session.async_payment_failed"
      : "checkout.session.completed";

  try {
    const record = await processNormalizedEvent(
      {
        id: eventId,
        type: eventType,
        sessionId: `cs_demo_${crypto.randomUUID().slice(0, 10)}`,
        customerEmail: patient.email,
        amountCents: plan.priceCents,
        metadata: {
          intakeId: `int_demo_${crypto.randomUUID().slice(0, 8)}`,
          planId: plan.id,
          planName: plan.name,
          patientName: patient.fullName,
          patientPhone: patient.phone,
          patientState: patient.state,
          utm_source: "wordpress",
          utm_campaign: "telehealth-demo",
        },
      },
      { store: defaultEventStore },
    );

    return NextResponse.json({ record, records: defaultEventStore.listRecords() });
  } catch (err) {
    if (err instanceof GhlSyncError) {
      return NextResponse.json(
        { error: err.message, records: defaultEventStore.listRecords() },
        { status: 500 },
      );
    }
    throw err;
  }
}
