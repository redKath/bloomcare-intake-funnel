import crypto from "node:crypto";
import type Stripe from "stripe";
import {
  defaultEventStore,
  type WebhookAuditRecord,
  type WebhookEventStore,
} from "@/lib/event-store";
import {
  GhlSyncError,
  syncIntakeToGhl,
  type CrmSyncInput,
  type CrmSyncResult,
} from "@/lib/ghl-adapter";
import { logEvent } from "@/lib/logger";

export interface NormalizedWebhookEvent {
  id: string;
  type: string;
  sessionId: string;
  customerEmail: string;
  amountCents: number;
  metadata: Record<string, string>;
}

export interface WebhookProcessorDeps {
  store?: WebhookEventStore;
  syncCrm?: (input: CrmSyncInput) => Promise<CrmSyncResult>;
  now?: () => Date;
}

export function normalizeStripeEvent(event: Stripe.Event): NormalizedWebhookEvent | null {
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_failed"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    return {
      id: event.id,
      type: event.type,
      sessionId: session.id,
      customerEmail:
        session.customer_details?.email || session.customer_email || "unknown@example.com",
      amountCents: session.amount_total ?? 0,
      metadata: (session.metadata ?? {}) as Record<string, string>,
    };
  }

  return null;
}

export async function processNormalizedEvent(
  event: NormalizedWebhookEvent,
  deps: WebhookProcessorDeps = {},
): Promise<WebhookAuditRecord> {
  const store = deps.store ?? defaultEventStore;
  const syncCrm = deps.syncCrm ?? syncIntakeToGhl;
  const receivedAt = (deps.now ? deps.now() : new Date()).toISOString();

  if (store.hasProcessed(event.id)) {
    const duplicateRecord: WebhookAuditRecord = {
      id: `aud_${crypto.randomUUID().slice(0, 10)}`,
      stripeEventId: event.id,
      eventType: event.type,
      receivedAt,
      status: "duplicate",
      crmMode: "none",
      intakeId: event.metadata.intakeId,
      patientEmail: event.customerEmail,
      planName: event.metadata.planName,
      tagsApplied: [],
    };
    store.recordOutcome(duplicateRecord, false);
    logEvent("info", "webhook.duplicate_skipped", { stripeEventId: event.id });
    return duplicateRecord;
  }

  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_failed"
  ) {
    const ignoredRecord: WebhookAuditRecord = {
      id: `aud_${crypto.randomUUID().slice(0, 10)}`,
      stripeEventId: event.id,
      eventType: event.type,
      receivedAt,
      status: "ignored",
      crmMode: "none",
      tagsApplied: [],
    };
    store.recordOutcome(ignoredRecord, false);
    return ignoredRecord;
  }

  const outcome = event.type === "checkout.session.completed" ? "paid" : "failed";

  try {
    const crmResult = await syncCrm({
      intakeId: event.metadata.intakeId || "unknown",
      stripeSessionId: event.sessionId,
      patientName: event.metadata.patientName || "Demo Patient",
      email: event.customerEmail,
      phone: event.metadata.patientPhone,
      state: event.metadata.patientState,
      planName: event.metadata.planName || "Telehealth Consult",
      amountCents: event.amountCents,
      outcome,
      utmSource: event.metadata.utm_source,
      utmCampaign: event.metadata.utm_campaign,
    });

    const record: WebhookAuditRecord = {
      id: `aud_${crypto.randomUUID().slice(0, 10)}`,
      stripeEventId: event.id,
      eventType: event.type,
      receivedAt,
      status: "processed",
      crmMode: crmResult.mode,
      intakeId: event.metadata.intakeId,
      patientEmail: event.customerEmail,
      planName: event.metadata.planName,
      ghlContactId: crmResult.contactId,
      tagsApplied: crmResult.tagsApplied,
      pipelineStage: crmResult.pipelineStage,
      crmPayloadPreview: crmResult.payloadPreview,
    };
    store.recordOutcome(record, true);
    return record;
  } catch (err) {
    if (!(err instanceof GhlSyncError)) {
      throw err;
    }

    logEvent("error", "webhook.crm_sync_failed", {
      stripeEventId: event.id,
      errorMessage: err.message,
      statusCode: err.statusCode,
    });

    const failedRecord: WebhookAuditRecord = {
      id: `aud_${crypto.randomUUID().slice(0, 10)}`,
      stripeEventId: event.id,
      eventType: event.type,
      receivedAt,
      status: "failed",
      crmMode: "live",
      intakeId: event.metadata.intakeId,
      patientEmail: event.customerEmail,
      planName: event.metadata.planName,
      tagsApplied: [],
      errorMessage: err.message,
    };
    store.recordOutcome(failedRecord, false);
    throw err;
  }
}
