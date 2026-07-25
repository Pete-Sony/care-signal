import "server-only";

import { createFallbackPlan } from "@/domain/fallback";
import {
  CONTENT_VERSION,
  CONTRACT_VERSION,
  POLICY_VERSION,
  PROMPT_VERSION,
  type ResponsePlanEnvelope,
  type ResponsePlanRequest,
  type SafetyRouteEnvelope,
} from "@/domain/contracts";
import {
  decideSafety,
  isFixedSafetyRoute,
} from "@/domain/safety";
import { validateResponsePlan } from "@/domain/validation";

import type { ResponsePlanProvider } from "./gemini";

export interface GenerateOptions {
  provider?: ResponsePlanProvider;
  audio?: {
    mimeType: string;
    bytes: Uint8Array;
  };
  forceFallback?: boolean;
}

export async function generateResponsePlan(
  request: ResponsePlanRequest,
  options: GenerateOptions = {},
): Promise<ResponsePlanEnvelope | SafetyRouteEnvelope> {
  const decision = decideSafety(request);

  if (isFixedSafetyRoute(decision)) {
    return {
      ok: false,
      errorCode: "SAFETY_ROUTE_REQUIRES_LOCAL_CONTENT",
      decision,
    };
  }

  const fallback = (reason: string): ResponsePlanEnvelope => ({
    ok: true,
    plan: createFallbackPlan(request, decision),
    meta: {
      contractVersion: CONTRACT_VERSION,
      policyVersion: POLICY_VERSION,
      contentVersion: CONTENT_VERSION,
      promptVersion: PROMPT_VERSION,
      provider: "reviewed-fallback",
      fallbackReason: reason,
    },
  });

  if (options.forceFallback) return fallback("DEMO_MODE");
  if (!options.provider) return fallback("PROVIDER_NOT_CONFIGURED");

  try {
    const candidate = await options.provider.generate({
      request,
      decision,
      audio: options.audio,
    });
    const validation = validateResponsePlan(candidate, request, decision);

    if (!validation.ok || !validation.plan) {
      return fallback(validation.errorCodes.join(",") || "OUTPUT_INVALID");
    }

    return {
      ok: true,
      plan: { ...validation.plan, providerStatus: "generated" },
      meta: {
        contractVersion: CONTRACT_VERSION,
        policyVersion: POLICY_VERSION,
        contentVersion: CONTENT_VERSION,
        promptVersion: PROMPT_VERSION,
        provider: options.provider.name,
      },
    };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "AbortError"
        ? "PROVIDER_TIMEOUT"
        : "PROVIDER_ERROR";
    return fallback(reason);
  }
}
