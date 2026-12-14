import { z } from "zod";
import { getActivePreset } from "@/config";

export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY","DC",
] as const;

export function isAtLeast18(dobIso: string, referenceDate = new Date()): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dob = new Date(Date.UTC(year, month - 1, day));
  if (
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return false;
  }

  let age = referenceDate.getUTCFullYear() - year;
  const monthDiff = referenceDate.getUTCMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < day)) {
    age -= 1;
  }
  return age >= 18 && age <= 120;
}

export const UtmSchema = z.object({
  utm_source: z.string().max(100).optional(),
  utm_medium: z.string().max(100).optional(),
  utm_campaign: z.string().max(100).optional(),
  utm_content: z.string().max(100).optional(),
  utm_term: z.string().max(100).optional(),
  ref: z.string().max(100).optional(),
});

export const IntakeSubmissionSchema = z
  .object({
    planId: z.string().min(1, "Select a care plan."),
    primaryGoal: z.string().min(2, "Select a primary care goal."),
    preferredVisit: z.enum(["async", "video"]),
    preferredProviderId: z.string().optional(),
    fullName: z.string().trim().min(2, "Enter your full name.").max(120),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+().\-\s]{7,20}$/, "Enter a valid phone number."),
    state: z.enum(US_STATES, {
      errorMap: () => ({ message: "Select a valid U.S. state." }),
    }),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format.")
      .refine((val) => isAtLeast18(val), "Patient must be at least 18 years old."),
    nonPhiAcknowledged: z.literal(true, {
      errorMap: () => ({ message: "Confirm this is demo data with no real PHI." }),
    }),
    telehealthConsent: z.literal(true, {
      errorMap: () => ({ message: "Accept the telehealth consultation terms." }),
    }),
    utm: UtmSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const preset = getActivePreset();
    const validPlan = preset.plans.some((plan) => plan.id === data.planId);
    if (!validPlan) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["planId"],
        message: "Selected plan is not available for the active clinic.",
      });
    }
  });

export type IntakeSubmission = z.infer<typeof IntakeSubmissionSchema>;
export type UtmParams = z.infer<typeof UtmSchema>;
