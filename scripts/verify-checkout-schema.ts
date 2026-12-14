import assert from "node:assert/strict";
import { IntakeSubmissionSchema, isAtLeast18 } from "../src/lib/intake-schema";
import { createStripeClient, StripeConfigurationError } from "../src/lib/stripe";

const fixedClock = new Date("2026-12-14T00:00:00Z");

const validPayload = {
  planId: "pantropiko-care",
  primaryGoal: "Weight & Metabolic Health",
  preferredVisit: "async",
  preferredProviderId: "dr-jhoanna",
  fullName: "Maloi Ricalde",
  email: "maloi.demo@example.com",
  phone: "555-014-2024",
  state: "CA",
  dateOfBirth: "1996-05-27",
  nonPhiAcknowledged: true,
  telehealthConsent: true,
  utm: { utm_source: "wordpress", utm_campaign: "spring-intake" },
};

const valid = IntakeSubmissionSchema.safeParse(validPayload);
assert.equal(valid.success, true, "Valid intake payload must pass");

assert.equal(isAtLeast18("2008-12-14", fixedClock), true, "Exact 18th birthday must pass");
assert.equal(isAtLeast18("2008-12-15", fixedClock), false, "One day before 18th birthday must fail");
assert.equal(isAtLeast18("2000-02-29", fixedClock), true, "Leap-year adult DOB must pass");
assert.equal(isAtLeast18("2020-02-31", fixedClock), false, "Invalid calendar date must fail");

const minor = IntakeSubmissionSchema.safeParse({
  ...validPayload,
  dateOfBirth: "2015-01-01",
});
assert.equal(minor.success, false, "Under-18 patient must be rejected");

const tamperedPlan = IntakeSubmissionSchema.safeParse({
  ...validPayload,
  planId: "free-plan-hack",
});
assert.equal(tamperedPlan.success, false, "Unknown planId must be rejected");

assert.throws(
  () => createStripeClient("sk_test_replace_me"),
  StripeConfigurationError,
  "Placeholder Stripe key must throw StripeConfigurationError",
);

console.log(
  JSON.stringify({
    ok: true,
    checked: ["valid", "18-boundary", "invalid-date", "unknown-plan", "stripe-config-error"],
  }),
);
