import { z } from "zod";

export const BillingModeSchema = z.enum(["payment", "subscription"]);

export const PlanSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  tagline: z.string().min(1),
  priceCents: z.number().int().positive(),
  currency: z.literal("usd"),
  mode: BillingModeSchema,
  intervalLabel: z.string().min(1),
  badge: z.string().optional(),
  features: z.array(z.string().min(1)).min(1),
  stripePriceIdEnv: z.string().optional(),
});

export const ProviderSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  credentials: z.string().min(1),
  specialty: z.string().min(1),
  states: z.string().min(1),
  initials: z.string().min(1).max(3),
});

export const DemoPatientSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(7),
  state: z.string().length(2),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  primaryGoal: z.string().min(1),
  preferredVisit: z.enum(["async", "video"]),
});

export const FunnelPresetSchema = z.object({
  id: z.string().min(1),
  schemaType: z.enum(["MedicalBusiness", "ProfessionalService"]),
  brand: z.object({
    name: z.string().min(1),
    shortName: z.string().min(1),
    tagline: z.string().min(1),
    description: z.string().min(1),
    supportEmail: z.string().email(),
    supportPhone: z.string().min(7),
    serviceArea: z.string().min(1),
    complianceNotice: z.string().min(1),
  }),
  hero: z.object({
    eyebrow: z.string().min(1),
    headline: z.string().min(1),
    subheadline: z.string().min(1),
    primaryCta: z.string().min(1),
    trustPoints: z.array(z.string().min(1)).min(1),
  }),
  providers: z.array(ProviderSchema).min(1),
  plans: z.array(PlanSchema).min(1),
  goalOptions: z.array(z.string().min(1)).min(1),
  crm: z.object({
    tags: z.object({
      intakeStarted: z.string().min(1),
      paidCheckout: z.string().min(1),
      paymentFailed: z.string().min(1),
    }),
    pipelineStageName: z.string().min(1),
    sourceLabel: z.string().min(1),
  }),
  demoPatients: z.array(DemoPatientSchema).min(1),
});

export type FunnelPreset = z.infer<typeof FunnelPresetSchema>;
export type PlanConfig = z.infer<typeof PlanSchema>;
export type ProviderConfig = z.infer<typeof ProviderSchema>;
export type DemoPatient = z.infer<typeof DemoPatientSchema>;
