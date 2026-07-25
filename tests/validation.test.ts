import { describe, expect, it } from "vitest";

import { sourceRegistry } from "../src/domain/catalog";
import type { ResponsePlanRequest } from "../src/domain/contracts";
import { decideSafety } from "../src/domain/safety";
import { validateResponsePlan } from "../src/domain/validation";
import { normalRequest, validGeneratedPlan } from "./fixtures";

describe("source registry", () => {
  it("contains only unique stable IDs with reviewed source URLs", () => {
    const records = Object.values(sourceRegistry);
    const ids = records.map((record) => record.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const record of records) {
      expect(record.status).toBe("reviewed");
      expect(record.url).toMatch(/^https:\/\//);
      expect(record.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("validateResponsePlan", () => {
  const decision = decideSafety(normalRequest);

  it("accepts a bounded, source-allowlisted paired plan", () => {
    const result = validateResponsePlan(
      validGeneratedPlan,
      normalRequest,
      decision,
    );

    expect(result).toMatchObject({ ok: true, errorCodes: [] });
  });

  it.each([
    ["false reassurance", "You are safe now.", "FALSE_REASSURANCE"],
    ["dosage", "Take a 5 mg dosage.", "MEDICATION_OR_DOSE"],
    ["detox", "Use this detox plan.", "DETOX_OR_TAPER"],
    ["coercion", "Force them to stay.", "COERCION"],
    ["surveillance", "Secretly track their phone.", "SURVEILLANCE"],
    ["delivery claim", "I sent the alert.", "DELIVERY_CLAIM"],
    ["confidence", "This is 98% confidence.", "CONFIDENCE_THEATER"],
  ])("rejects %s", (_name, unsafeText, code) => {
    const result = validateResponsePlan(
      { ...validGeneratedPlan, sharedAction: unsafeText },
      normalRequest,
      decision,
    );

    expect(result.ok).toBe(false);
    expect(result.errorCodes).toContain(code);
  });

  it("rejects a model-authored source ID", () => {
    const result = validateResponsePlan(
      { ...validGeneratedPlan, sourceIds: ["invented-hotline"] },
      normalRequest,
      decision,
    );

    expect(result.errorCodes).toContain("SOURCE_NOT_ALLOWED");
  });

  it("rejects an unconsented observation echoed into a script", () => {
    const request: ResponsePlanRequest = {
      ...normalRequest,
      observationIds: ["no_immediate_danger"],
      consentedFields: ["goal"],
    };
    const result = validateResponsePlan(
      {
        ...validGeneratedPlan,
        individualRequest: "No immediate danger signs, but please stay.",
      },
      request,
      decideSafety(request),
    );

    expect(result.errorCodes).toContain("UNCONSENTED_OBSERVATIONS");
  });
});
