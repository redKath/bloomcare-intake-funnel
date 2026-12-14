import crypto from "node:crypto";
import { getActivePreset } from "@/config";
import { readEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";

export class GhlSyncError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = "GhlSyncError";
    this.statusCode = statusCode;
  }
}

export interface CrmSyncInput {
  intakeId: string;
  stripeSessionId: string;
  patientName: string;
  email: string;
  phone?: string;
  state?: string;
  planName: string;
  amountCents: number;
  outcome: "paid" | "failed";
  utmSource?: string;
  utmCampaign?: string;
}

export interface CrmSyncResult {
  mode: "live" | "mock";
  contactId: string;
  tagsApplied: string[];
  pipelineStage?: string;
  payloadPreview: Record<string, unknown>;
}

const GHL_API_BASE = "https://services.leadconnectorhq.com";
const GHL_API_VERSION = "2021-07-28";

export function isGhlConfigured(): boolean {
  const env = readEnv();
  return Boolean(env.GHL_API_KEY && env.GHL_LOCATION_ID);
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  return {
    firstName: parts[0] || "Patient",
    lastName: parts.slice(1).join(" ") || "",
  };
}

export async function syncIntakeToGhl(input: CrmSyncInput): Promise<CrmSyncResult> {
  const preset = getActivePreset();
  const env = readEnv();
  const { firstName, lastName } = splitName(input.patientName);
  const tags =
    input.outcome === "paid"
      ? [preset.crm.tags.intakeStarted, preset.crm.tags.paidCheckout]
      : [preset.crm.tags.intakeStarted, preset.crm.tags.paymentFailed];

  const locationId = env.GHL_LOCATION_ID ?? "loc_demo_bloomcare";
  const pipelineId = env.GHL_PIPELINE_ID;
  const stageId = env.GHL_STAGE_ID;

  const contactPayload = {
    locationId,
    firstName,
    lastName,
    name: input.patientName,
    email: input.email,
    phone: input.phone || undefined,
    state: input.state || undefined,
    source: `${preset.crm.sourceLabel} (${input.utmSource || "direct"})`,
    tags,
    customFields: [
      { key: "intake_id", field_value: input.intakeId },
      { key: "stripe_session_id", field_value: input.stripeSessionId },
      { key: "care_plan", field_value: input.planName },
      { key: "utm_campaign", field_value: input.utmCampaign || "none" },
    ],
  };

  const opportunityPayload =
    input.outcome === "paid"
      ? {
          locationId,
          pipelineId: pipelineId ?? "pipe_demo_consults",
          pipelineStageId: stageId ?? "stage_demo_new_paid",
          name: `${input.patientName} — ${input.planName}`,
          status: "open",
          monetaryValue: input.amountCents / 100,
        }
      : null;

  if (!env.GHL_API_KEY || !env.GHL_LOCATION_ID) {
    const mockContactId = `ghl_mock_${crypto.randomUUID().slice(0, 10)}`;
    logEvent("info", "ghl.mock_sync_completed", {
      intakeId: input.intakeId,
      contactId: mockContactId,
      tags,
      outcome: input.outcome,
    });

    return {
      mode: "mock",
      contactId: mockContactId,
      tagsApplied: tags,
      pipelineStage: input.outcome === "paid" ? preset.crm.pipelineStageName : undefined,
      payloadPreview: {
        endpoint: "POST /contacts/upsert",
        contactPayload,
        ...(opportunityPayload
          ? { opportunityEndpoint: "POST /opportunities/", opportunityPayload }
          : {}),
      },
    };
  }

  const headers = {
    Authorization: `Bearer ${env.GHL_API_KEY}`,
    Version: GHL_API_VERSION,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  let upsertRes: Response;
  try {
    upsertRes = await fetch(`${GHL_API_BASE}/contacts/upsert`, {
      method: "POST",
      headers,
      body: JSON.stringify(contactPayload),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    if (err instanceof TypeError || (err instanceof DOMException && err.name === "TimeoutError")) {
      throw new GhlSyncError(`GHL network request failed: ${err.message}`);
    }
    throw err;
  }

  if (!upsertRes.ok) {
    const text = await upsertRes.text();
    throw new GhlSyncError(
      `GHL contact upsert failed (${upsertRes.status}): ${text.slice(0, 200)}`,
      upsertRes.status,
    );
  }

  const upsertData = (await upsertRes.json()) as { contact?: { id?: string }; id?: string };
  const contactId = upsertData.contact?.id ?? upsertData.id ?? "unknown";

  if (opportunityPayload && pipelineId && stageId) {
    try {
      const oppRes = await fetch(`${GHL_API_BASE}/opportunities/`, {
        method: "POST",
        headers,
        body: JSON.stringify({ ...opportunityPayload, contactId }),
        signal: AbortSignal.timeout(8000),
      });
      if (!oppRes.ok) {
        const text = await oppRes.text();
        logEvent("warn", "ghl.opportunity_create_failed", {
          intakeId: input.intakeId,
          contactId,
          status: oppRes.status,
          detail: text.slice(0, 200),
        });
      }
    } catch (err) {
      if (err instanceof TypeError || (err instanceof DOMException && err.name === "TimeoutError")) {
        logEvent("warn", "ghl.opportunity_network_error", {
          intakeId: input.intakeId,
          contactId,
          message: err.message,
        });
      } else {
        throw err;
      }
    }
  }

  logEvent("info", "ghl.live_sync_completed", {
    intakeId: input.intakeId,
    contactId,
    tags,
    outcome: input.outcome,
  });

  return {
    mode: "live",
    contactId,
    tagsApplied: tags,
    pipelineStage: input.outcome === "paid" ? preset.crm.pipelineStageName : undefined,
    payloadPreview: {
      endpoint: "POST /contacts/upsert",
      contactPayload,
      ...(opportunityPayload
        ? { opportunityEndpoint: "POST /opportunities/", opportunityPayload }
        : {}),
    },
  };
}
