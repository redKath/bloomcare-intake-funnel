import assert from "node:assert/strict";
import { getActivePreset } from "../src/config";
import { buildOrganizationJsonLd } from "../src/lib/seo";

const preset = getActivePreset();
const jsonLd = buildOrganizationJsonLd();

assert.equal(preset.id, "telehealth", "Default preset should be telehealth");
assert.ok(preset.plans.length >= 3, "Preset should include at least 3 plans");
assert.ok(preset.providers.length >= 4, "Preset should include at least 4 providers");
assert.equal(jsonLd["@type"], "MedicalBusiness", "JSON-LD @type should match preset schemaType");
assert.equal(
  jsonLd.hasOfferCatalog.itemListElement.length,
  preset.plans.length,
  "JSON-LD OfferCatalog should list every plan",
);

console.log(
  JSON.stringify({
    ok: true,
    preset: preset.id,
    brand: preset.brand.name,
    plans: preset.plans.map((p) => p.id),
    jsonLdType: jsonLd["@type"],
  }),
);
