import Stripe from "stripe";
import { readEnv } from "@/lib/env";

export class StripeConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StripeConfigurationError";
  }
}

export function isStripeConfigured(secretKey = readEnv().STRIPE_SECRET_KEY): boolean {
  if (!secretKey) return false;
  return (
    (secretKey.startsWith("sk_test_") || secretKey.startsWith("sk_live_")) &&
    !secretKey.includes("replace_me")
  );
}

export function createStripeClient(secretKey = readEnv().STRIPE_SECRET_KEY): Stripe {
  if (!isStripeConfigured(secretKey) || !secretKey) {
    throw new StripeConfigurationError("STRIPE_SECRET_KEY is not configured.");
  }
  return new Stripe(secretKey);
}
