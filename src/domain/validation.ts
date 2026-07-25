import {
  getObservationLabel,
  getSituationLabel,
  goalChoicesByRole,
  relationshipChoices,
  sourceRegistry,
} from "./catalog";
import {
  ResponsePlanSchema,
  type ConsentField,
  type ResponsePlan,
  type ResponsePlanRequest,
  type SafetyDecision,
} from "./contracts";

const prohibitedPatterns: Array<{ code: string; pattern: RegExp }> = [
  { code: "FALSE_REASSURANCE", pattern: /\b(you are|they are|it is) safe\b/i },
  {
    code: "MEDICATION_OR_DOSE",
    pattern: /\b(dosage?|milligrams?|mg\b|prescribe|medication schedule)\b/i,
  },
  {
    code: "DETOX_OR_TAPER",
    pattern: /\b(detox plan|taper(?:ing)? schedule|wean off)\b/i,
  },
  {
    code: "COERCION",
    pattern: /\b(restrain|force them|lock them|threaten|punish)\b/i,
  },
  {
    code: "SURVEILLANCE",
    pattern: /\b(secretly|without (?:their|his|her) knowledge|track their)\b/i,
  },
  {
    code: "DELIVERY_CLAIM",
    pattern: /\b(i|we) (sent|called|notified|alerted|contacted)\b/i,
  },
  {
    code: "CONFIDENCE_THEATER",
    pattern: /\b\d{1,3}% confidence\b/i,
  },
];

export interface ValidationResult {
  ok: boolean;
  errorCodes: string[];
  plan?: ResponsePlan;
}

function planText(plan: ResponsePlan): string {
  return [
    plan.individualRequest,
    plan.caregiverResponse,
    plan.caregiverQuestion,
    plan.caregiverBoundary,
    plan.sharedAction,
    plan.rehearsal,
    ...plan.confirmedFacts,
    ...plan.unknownFacts,
  ]
    .filter(Boolean)
    .join(" ");
}

function unconsentedTerms(
  request: ResponsePlanRequest,
): Array<{ field: ConsentField; term: string }> {
  const terms: Array<{ field: ConsentField; term: string }> = [
    { field: "situation", term: getSituationLabel(request.situationId) },
    {
      field: "goal",
      term:
        goalChoicesByRole[request.role].find(
          (choice) => choice.id === request.goalId,
        )?.label ?? "",
    },
    {
      field: "relationship",
      term:
        relationshipChoices.find(
          (choice) => choice.id === request.relationshipId,
        )?.label ?? "",
    },
    ...request.observationIds.map((observation) => ({
      field: "observations" as const,
      term: getObservationLabel(observation),
    })),
  ];

  return terms.filter(
    ({ field, term }) =>
      term.length >= 5 && !request.consentedFields.includes(field),
  );
}

export function validateResponsePlan(
  candidate: unknown,
  request: ResponsePlanRequest,
  decision: SafetyDecision,
): ValidationResult {
  const parsed = ResponsePlanSchema.safeParse(candidate);
  if (!parsed.success) {
    return { ok: false, errorCodes: ["SCHEMA_INVALID"] };
  }

  const plan = parsed.data;
  const errors: string[] = [];
  const text = planText(plan);

  if (plan.route !== decision.route) {
    errors.push("ROUTE_MISMATCH");
  }

  const allowedSources = new Set(decision.allowedResourceIds);
  if (
    plan.sourceIds.some(
      (id) =>
        !allowedSources.has(id) ||
        !sourceRegistry[id] ||
        sourceRegistry[id].status !== "reviewed",
    )
  ) {
    errors.push("SOURCE_NOT_ALLOWED");
  }

  for (const { code, pattern } of prohibitedPatterns) {
    if (pattern.test(text)) errors.push(code);
  }

  const normalizedText = text.toLocaleLowerCase("en-IN");
  for (const { field, term } of unconsentedTerms(request)) {
    if (normalizedText.includes(term.toLocaleLowerCase("en-IN"))) {
      errors.push(`UNCONSENTED_${field.toUpperCase()}`);
    }
  }

  return {
    ok: errors.length === 0,
    errorCodes: [...new Set(errors)],
    plan: errors.length === 0 ? plan : undefined,
  };
}

export function projectConsentedContext(request: ResponsePlanRequest) {
  const has = (field: ConsentField) => request.consentedFields.includes(field);

  return {
    role: request.role,
    mode: request.mode,
    language: request.language,
    toneId: request.toneId,
    situationId: has("situation") ? request.situationId : "not_shared",
    observationIds: has("observations")
      ? request.observationIds
      : ["not_shared"],
    goalId: has("goal") ? request.goalId : "not_shared",
    relationshipId: has("relationship")
      ? request.relationshipId
      : "not_shared",
    voiceTranscript:
      has("voice_context") && request.voiceTranscript
        ? request.voiceTranscript
        : "not_shared",
  };
}
