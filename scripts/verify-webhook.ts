import assert from "node:assert/strict";
import { createInMemoryEventStore } from "../src/lib/event-store";
import { GhlSyncError } from "../src/lib/ghl-adapter";
import { processNormalizedEvent } from "../src/lib/webhook-processor";

async function main() {
  const store = createInMemoryEventStore();
  const fixedNow = () => new Date("2026-12-14T06:00:00Z");

  const paidEvent = {
    id: "evt_test_001",
    type: "checkout.session.completed",
    sessionId: "cs_test_001",
    customerEmail: "maloi.demo@example.com",
    amountCents: 12900,
    metadata: {
      intakeId: "int_test_001",
      planName: "Pantropiko Metabolic Care",
      patientName: "Maloi Ricalde",
      patientPhone: "555-014-2024",
      patientState: "CA",
      utm_source: "wordpress",
      utm_campaign: "spring",
    },
  };

  const first = await processNormalizedEvent(paidEvent, { store, now: fixedNow });
  assert.equal(first.status, "processed", "First delivery must process");
  assert.equal(first.receivedAt, "2026-12-14T06:00:00.000Z");
  assert.ok(first.tagsApplied.includes("bloom-paid-consult"), "Paid tag must be applied");
  assert.equal(first.pipelineStage, "New Consult Paid", "Pipeline stage must be set");

  const replay = await processNormalizedEvent(paidEvent, { store, now: fixedNow });
  assert.equal(replay.status, "duplicate", "Duplicate Stripe event ID must be skipped");
  assert.equal(replay.tagsApplied.length, 0, "Duplicate must not re-sync CRM");

  const failed = await processNormalizedEvent(
    {
      ...paidEvent,
      id: "evt_test_002",
      type: "checkout.session.async_payment_failed",
    },
    { store, now: fixedNow },
  );
  assert.equal(failed.status, "processed", "Failed payment event must sync recovery tag");
  assert.ok(failed.tagsApplied.includes("bloom-payment-failed"), "Failed tag must be applied");

  // Error path: transient GhlSyncError must record failure and NOT mark event processed so retries succeed.
  const retryEvent = { ...paidEvent, id: "evt_test_003" };
  await assert.rejects(
    () =>
      processNormalizedEvent(retryEvent, {
        store,
        now: fixedNow,
        syncCrm: async () => {
          throw new GhlSyncError("GHL temporary 503", 503);
        },
      }),
    GhlSyncError,
  );
  assert.equal(store.hasProcessed("evt_test_003"), false, "Failed sync must remain retryable");

  const recovered = await processNormalizedEvent(retryEvent, { store, now: fixedNow });
  assert.equal(recovered.status, "processed", "Retry after transient GHL failure must succeed");

  console.log(
    JSON.stringify({
      ok: true,
      checked: ["paid-sync", "idempotent-replay", "failed-payment-tag", "ghl-error-retry"],
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
