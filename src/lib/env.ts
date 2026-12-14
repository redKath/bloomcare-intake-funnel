import { z } from "zod";

const EnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  VERCEL_URL: z.string().min(1).optional(),
  NEXT_PUBLIC_ACTIVE_PRESET: z.string().min(1).optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  GHL_API_KEY: z.string().optional(),
  GHL_LOCATION_ID: z.string().optional(),
  GHL_PIPELINE_ID: z.string().optional(),
  GHL_STAGE_ID: z.string().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

function emptyToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function readEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  return EnvSchema.parse({
    NEXT_PUBLIC_SITE_URL: emptyToUndefined(source.NEXT_PUBLIC_SITE_URL),
    VERCEL_URL: emptyToUndefined(source.VERCEL_URL),
    NEXT_PUBLIC_ACTIVE_PRESET: emptyToUndefined(source.NEXT_PUBLIC_ACTIVE_PRESET),
    STRIPE_SECRET_KEY: emptyToUndefined(source.STRIPE_SECRET_KEY),
    STRIPE_WEBHOOK_SECRET: emptyToUndefined(source.STRIPE_WEBHOOK_SECRET),
    GHL_API_KEY: emptyToUndefined(source.GHL_API_KEY),
    GHL_LOCATION_ID: emptyToUndefined(source.GHL_LOCATION_ID),
    GHL_PIPELINE_ID: emptyToUndefined(source.GHL_PIPELINE_ID),
    GHL_STAGE_ID: emptyToUndefined(source.GHL_STAGE_ID),
  });
}
