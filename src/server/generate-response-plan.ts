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
  extractTranscriptSafetySignals,
  isFixedSafetyRoute,
} from "@/domain/safety";
import { validateResponsePlan } from "@/domain/validation";

import type { ResponsePlanProvider } from "./gemini";

export interface GenerateOptions {
  provider?: ResponsePlanProvider;
  forceFallback?: boolean;
}

export async function generateResponsePlan(
  request: ResponsePlanRequest,
  options: GenerateOptions = {},
): Promise<ResponsePlanEnvelope | SafetyRouteEnvelope> {
  const decision = decideSafety(request);
  const voiceSafetySignals = extractTranscriptSafetySignals(
    request.voiceTranscript,
  );

  if (isFixedSafetyRoute(decision)) {
    return {
      ok: false,
      errorCode: "SAFETY_ROUTE_REQUIRES_LOCAL_CONTENT",
      decision,
    };
  }

  const fallback = (reason: string): ResponsePlanEnvelope => {
    const plan = createFallbackPlan(request, decision);
    return {
      ok: true,
      plan,
      meta: {
      contractVersion: CONTRACT_VERSION,
      policyVersion: POLICY_VERSION,
      contentVersion: CONTENT_VERSION,
      promptVersion: PROMPT_VERSION,
      provider: "reviewed-fallback",
      fallbackReason: reason,
      safetyRoute: decision.route,
      safetyReasonCode: decision.reasonCode,
      consentedFields: request.consentedFields,
      sourceIds: plan.sourceIds,
      validationStatus: "reviewed_fallback",
      voiceSafetySignals,
      },
    };
  };

  if (options.forceFallback) return fallback("DEMO_MODE");
  if (!options.provider) return fallback("PROVIDER_NOT_CONFIGURED");

  try {
    const candidate = await options.provider.generate({
      request,
      decision,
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
        safetyRoute: decision.route,
        safetyReasonCode: decision.reasonCode,
        consentedFields: request.consentedFields,
        sourceIds: validation.plan.sourceIds,
        validationStatus: "passed",
        voiceSafetySignals,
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
