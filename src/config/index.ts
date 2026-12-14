import { readEnv } from "@/lib/env";
import { telehealthPreset } from "./presets/telehealth";
import { FunnelPresetSchema, type FunnelPreset, type PlanConfig } from "./types";

const PRESETS: Record<string, FunnelPreset> = {
  telehealth: telehealthPreset,
};

export function getActivePreset(presetKey?: string): FunnelPreset {
  const key = presetKey ?? readEnv().NEXT_PUBLIC_ACTIVE_PRESET ?? "telehealth";
  const raw = PRESETS[key] ?? telehealthPreset;
  return FunnelPresetSchema.parse(raw);
}

export function getPlanById(planId: string, presetKey?: string): PlanConfig | undefined {
  return getActivePreset(presetKey).plans.find((plan) => plan.id === planId);
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}
