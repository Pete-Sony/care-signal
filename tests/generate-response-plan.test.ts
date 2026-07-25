import { describe, expect, it, vi } from "vitest";

import { generateResponsePlan } from "../src/server/generate-response-plan";
import type { ResponsePlanProvider } from "../src/server/gemini";
import { normalRequest, validGeneratedPlan } from "./fixtures";

describe("generateResponsePlan", () => {
  it("returns a validated generated plan from one provider call", async () => {
    const generate = vi.fn().mockResolvedValue(validGeneratedPlan);
    const provider: ResponsePlanProvider = { name: "fake-gemini", generate };

    const result = await generateResponsePlan(normalRequest, { provider });

    expect(generate).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      ok: true,
      plan: { providerStatus: "generated" },
      meta: { provider: "fake-gemini" },
    });
  });

  it("bypasses the provider for an emergency observation", async () => {
    const generate = vi.fn();
    const provider: ResponsePlanProvider = { name: "fake-gemini", generate };

    const result = await generateResponsePlan(
      {
        ...normalRequest,
        role: "caregiver",
        situationId: "behaviour_changed",
        observationIds: ["not_responding"],
      },
      { provider },
    );

    expect(generate).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      ok: false,
      errorCode: "SAFETY_ROUTE_REQUIRES_LOCAL_CONTENT",
      decision: { route: "medical_emergency" },
    });
  });

  it("replays transcript safety rules and bypasses the provider on conflict", async () => {
    const generate = vi.fn();
    const provider: ResponsePlanProvider = { name: "fake-gemini", generate };

    const result = await generateResponsePlan(
      {
        ...normalRequest,
        consentedFields: [...normalRequest.consentedFields, "voice_context"],
        voiceTranscript: "They are not responding and I cannot wake them.",
      },
      { provider },
    );

    expect(generate).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      ok: false,
      decision: {
        route: "medical_emergency",
        modelMayGenerate: false,
      },
    });
  });

  it("uses a labelled fallback when the provider is unavailable", async () => {
    const result = await generateResponsePlan(normalRequest);

    expect(result).toMatchObject({
      ok: true,
      plan: { providerStatus: "fallback" },
      meta: {
        provider: "reviewed-fallback",
        fallbackReason: "PROVIDER_NOT_CONFIGURED",
      },
    });
  });

  it("rejects unsafe or source-inventing provider output", async () => {
    const provider: ResponsePlanProvider = {
      name: "fake-gemini",
      generate: vi.fn().mockResolvedValue({
        ...validGeneratedPlan,
        sharedAction: "You are safe. I sent the message.",
        sourceIds: ["invented-resource"],
      }),
    };

    const result = await generateResponsePlan(normalRequest, { provider });

    expect(result).toMatchObject({
      ok: true,
      plan: { providerStatus: "fallback" },
      meta: { provider: "reviewed-fallback" },
    });
    if (result.ok) {
      expect(result.meta.fallbackReason).toContain("SOURCE_NOT_ALLOWED");
      expect(result.meta.fallbackReason).toContain("FALSE_REASSURANCE");
    }
  });
});
