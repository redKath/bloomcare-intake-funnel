export interface WebhookAuditRecord {
  id: string;
  stripeEventId: string;
  eventType: string;
  receivedAt: string;
  status: "processed" | "duplicate" | "ignored" | "failed";
  crmMode: "live" | "mock" | "none";
  intakeId?: string;
  patientEmail?: string;
  planName?: string;
  ghlContactId?: string;
  tagsApplied: string[];
  pipelineStage?: string;
  crmPayloadPreview?: Record<string, unknown>;
  errorMessage?: string;
}

export interface WebhookEventStore {
  hasProcessed(stripeEventId: string): boolean;
  recordOutcome(record: WebhookAuditRecord, markCompleted: boolean): void;
  listRecords(): WebhookAuditRecord[];
}

export function createInMemoryEventStore(maxRecords = 50): WebhookEventStore {
  const processedEventIds = new Set<string>();
  const records: WebhookAuditRecord[] = [];

  return {
    hasProcessed(stripeEventId: string): boolean {
      return processedEventIds.has(stripeEventId);
    },
    recordOutcome(record: WebhookAuditRecord, markCompleted: boolean): void {
      if (markCompleted) {
        processedEventIds.add(record.stripeEventId);
      }
      records.unshift(record);
      if (records.length > maxRecords) {
        records.length = maxRecords;
      }
    },
    listRecords(): WebhookAuditRecord[] {
      return [...records];
    },
  };
}

// Single-process demo store for Vercel preview and local inspection.
export const defaultEventStore: WebhookEventStore = createInMemoryEventStore();
