"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, CopyCheck, Play, RefreshCw } from "lucide-react";
import type { WebhookAuditRecord } from "@/lib/event-store";

interface InspectorResponse {
  environment: {
    stripeMode: "stripe-test" | "simulated";
    webhookSecretConfigured: boolean;
    ghlMode: "live" | "mock";
  };
  records: WebhookAuditRecord[];
}

type PanelStatus =
  | { kind: "idle" }
  | { kind: "busy"; action: "paid" | "failed" | "replay" }
  | { kind: "error"; message: string };

export function InspectorPanel() {
  const [data, setData] = useState<InspectorResponse | null>(null);
  const [status, setStatus] = useState<PanelStatus>({ kind: "idle" });

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/api/inspector", { cache: "no-store" });
      if (!res.ok) {
        setStatus({ kind: "error", message: "Failed to load inspector state." });
        return;
      }
      const json = (await res.json()) as InspectorResponse;
      setData(json);
      setStatus({ kind: "idle" });
    } catch (err) {
      if (err instanceof TypeError || err instanceof SyntaxError) {
        setStatus({ kind: "error", message: "Network error while loading events." });
        return;
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  async function triggerSimulation(action: "paid" | "failed" | "replay") {
    setStatus({ kind: "busy", action });

    const lastProcessed = data?.records.find((r) => r.status === "processed");

    try {
      const res = await fetch("/api/inspector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          replayEventId: action === "replay" ? lastProcessed?.stripeEventId : undefined,
        }),
      });
      const json = (await res.json()) as { records?: WebhookAuditRecord[]; error?: string };
      if (!res.ok) {
        setStatus({ kind: "error", message: json.error ?? "Simulation request failed." });
      } else {
        setStatus({ kind: "idle" });
      }
      if (json.records && data) {
        setData({ ...data, records: json.records });
      } else {
        await fetchState();
      }
    } catch (err) {
      if (err instanceof TypeError || err instanceof SyntaxError) {
        setStatus({ kind: "error", message: "Network error while simulating webhook." });
        return;
      }
      throw err;
    }
  }

  const isBusy = status.kind === "busy";
  const lastProcessedId = data?.records.find((r) => r.status === "processed")?.stripeEventId;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium uppercase text-slate-500">Stripe Checkout</div>
          <div className="mt-1 font-semibold text-slate-900">
            {data?.environment.stripeMode === "stripe-test"
              ? "Live Stripe Test Mode"
              : "Simulated Demo Mode"}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium uppercase text-slate-500">Webhook Signature</div>
          <div className="mt-1 font-semibold text-slate-900">
            {data?.environment.webhookSecretConfigured
              ? "HMAC Verified (STRIPE_WEBHOOK_SECRET)"
              : "Awaiting STRIPE_WEBHOOK_SECRET"}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium uppercase text-slate-500">GoHighLevel CRM</div>
          <div className="mt-1 font-semibold text-slate-900">
            {data?.environment.ghlMode === "live"
              ? "Live GHL v2 API"
              : "Mock Mode (Payload Preview)"}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Test Webhook & CRM Pipeline</h2>
            <p className="text-xs text-slate-600">
              Runs the exact webhook processor, idempotency guard, and GoHighLevel v2 adapter used by{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">/api/webhooks/stripe</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchState()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void triggerSimulation("paid")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Simulate Paid Checkout
          </button>

          <button
            type="button"
            disabled={isBusy || !lastProcessedId}
            onClick={() => void triggerSimulation("replay")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <CopyCheck className="h-4 w-4" aria-hidden="true" />
            Replay Last Event (Idempotency)
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void triggerSimulation("failed")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Simulate Payment Failed
          </button>
        </div>

        {status.kind === "error" && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {status.message}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Recent Webhook & CRM Sync Events ({data?.records.length ?? 0})
        </h3>

        {!data || data.records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No webhook events recorded yet. Click <strong>Simulate Paid Checkout</strong> above or run{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              stripe listen --forward-to localhost:3000/api/webhooks/stripe
            </code>
            .
          </div>
        ) : (
          data.records.map((rec) => (
            <article key={rec.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {rec.status === "processed" ? (
                    <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  )}
                  <span className="font-mono text-sm font-semibold text-slate-900">{rec.eventType}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      rec.status === "processed"
                        ? "bg-teal-100 text-teal-800"
                        : rec.status === "duplicate"
                          ? "bg-slate-200 text-slate-700"
                          : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-500">{rec.stripeEventId}</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
                {rec.patientEmail && <span>Patient: {rec.patientEmail}</span>}
                {rec.planName && <span>Plan: {rec.planName}</span>}
                {rec.ghlContactId && <span>GHL Contact: {rec.ghlContactId}</span>}
                {rec.pipelineStage && <span>Stage: {rec.pipelineStage}</span>}
              </div>

              {rec.tagsApplied.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {rec.tagsApplied.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {rec.crmPayloadPreview && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-medium text-teal-800 hover:underline">
                    View GoHighLevel v2 API payload ({rec.crmMode} mode)
                  </summary>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                    {JSON.stringify(rec.crmPayloadPreview, null, 2)}
                  </pre>
                </details>
              )}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
