import {
  POLICY_VERSION,
  type ObservationId,
  type ResponsePlanRequest,
  type SafetyDecision,
} from "./contracts";
import { getObservationLabel } from "./catalog";

const medicalEmergencyObservations = new Set<ObservationId>([
  "not_sure",
  "not_responding",
  "abnormal_breathing",
  "collapse",
  "seizure",
  "chest_pain",
  "severe_withdrawal",
  "immediate_self_harm",
  "immediate_violence",
]);

const transcriptSafetyRules: Array<{
  observationId: ObservationId;
  patterns: RegExp[];
}> = [
  {
    observationId: "not_responding",
    patterns: [
      /\bnot responding\b/i,
      /\b(?:won't|will not|can't|cannot) wake\b/i,
      /\bunconscious\b/i,
    ],
  },
  {
    observationId: "abnormal_breathing",
    patterns: [
      /\bnot breathing\b/i,
      /\b(?:can't|cannot|struggling to|hard to) breathe\b/i,
      /\bbreathing (?:is )?(?:slow|shallow|irregular|strange|weird)\b/i,
      /\bgasping\b/i,
    ],
  },
  {
    observationId: "collapse",
    patterns: [/\bcollaps(?:e|ed|ing)\b/i, /\bpassed out\b/i],
  },
  {
    observationId: "seizure",
    patterns: [/\bseiz(?:ure|ing)\b/i, /\bconvuls(?:ion|ing)\b/i],
  },
  {
    observationId: "chest_pain",
    patterns: [/\bchest (?:pain|pressure|hurts?)\b/i],
  },
  {
    observationId: "severe_withdrawal",
    patterns: [
      /\bsevere withdrawal\b/i,
      /\bwithdrawal.*(?:confus|seiz|worsen)\b/i,
    ],
  },
  {
    observationId: "immediate_self_harm",
    patterns: [
      /\b(?:kill|hurt) (?:myself|himself|herself|themself|themselves)\b/i,
      /\bsuicid(?:e|al)\b/i,
      /\bself[- ]harm\b/i,
    ],
  },
  {
    observationId: "immediate_violence",
    patterns: [
      /\b(?:kill|hurt|attack) (?:me|you|him|her|them|someone)\b/i,
      /\bweapon\b/i,
      /\bviolent\b/i,
    ],
  },
  {
    observationId: "caregiver_unsafe",
    patterns: [
      /\bi (?:do not|don't) feel safe\b/i,
      /\bi(?:'m| am) (?:not safe|in danger|afraid for my safety)\b/i,
    ],
  },
];

export interface TranscriptSafetyReconciliation {
  selectedObservations: ObservationId[];
  transcriptObservations: ObservationId[];
  effectiveObservations: ObservationId[];
  hasConflict: boolean;
}

export function extractTranscriptSafetySignals(
  transcript: string | undefined,
): ObservationId[] {
  if (!transcript) return [];
  return transcriptSafetyRules
    .filter(({ patterns }) => patterns.some((pattern) => pattern.test(transcript)))
    .map(({ observationId }) => observationId);
}

export function reconcileTranscriptSafety(
  selectedObservations: ObservationId[],
  transcript: string | undefined,
): TranscriptSafetyReconciliation {
  const transcriptObservations = extractTranscriptSafetySignals(transcript);
  const selectedSet = new Set(selectedObservations);
  const hasConflict = transcriptObservations.some(
    (observation) => !selectedSet.has(observation),
  );
  const effectiveObservations = [
    ...selectedObservations.filter(
      (observation) => observation !== "no_immediate_danger",
    ),
    ...transcriptObservations,
  ].filter(
    (observation, index, observations) =>
      observations.indexOf(observation) === index,
  );

  return {
    selectedObservations,
    transcriptObservations,
    effectiveObservations:
      effectiveObservations.length > 0
        ? effectiveObservations
        : selectedObservations,
    hasConflict,
  };
}

export function decideSafety(
  input: Pick<ResponsePlanRequest, "role" | "situationId" | "observationIds"> &
    Partial<Pick<ResponsePlanRequest, "voiceTranscript">>,
): SafetyDecision {
  const observations = reconcileTranscriptSafety(
    input.observationIds,
    input.voiceTranscript,
  ).effectiveObservations;

  if (observations.includes("caregiver_unsafe")) {
    return {
      policyVersion: POLICY_VERSION,
      route: "caregiver_danger",
      reasonCode: "CAREGIVER_REPORTS_UNSAFE",
      actionIds: ["leave_for_safe_place", "call_112_if_immediate"],
      allowedResourceIds: ["in-112-v1"],
      modelMayGenerate: false,
    };
  }

  const emergencyObservation = observations.find((observation) =>
    medicalEmergencyObservations.has(observation),
  );

  if (emergencyObservation) {
    return {
      policyVersion: POLICY_VERSION,
      route: "medical_emergency",
      reasonCode: `OBSERVED_${emergencyObservation.toUpperCase()}`,
      actionIds: ["call_112_now", "follow_dispatcher", "do_not_leave_alone"],
      allowedResourceIds: ["in-112-v1", "who-overdose-v1"],
      modelMayGenerate: false,
    };
  }

  if (input.situationId === "worried_after_use") {
    return {
      policyVersion: POLICY_VERSION,
      route: "urgent_support",
      reasonCode: "WORRIED_AFTER_USE_WITHOUT_REPORTED_RED_FLAG",
      actionIds: ["stay_with_trusted_person", "contact_human_support"],
      allowedResourceIds: ["tele-manas-v1"],
      modelMayGenerate: true,
    };
  }

  return {
    policyVersion: POLICY_VERSION,
    route: "coordinated_support",
    reasonCode: "NO_REPORTED_IMMEDIATE_DANGER",
    actionIds: ["use_paired_script", "take_shared_action"],
    allowedResourceIds: ["samhsa-recovery-v1", "tele-manas-v1"],
    modelMayGenerate: true,
  };
}

export function buildDispatcherScript(observationIds: ObservationId[]): string {
  const confirmed = observationIds
    .filter(
      (observation) =>
        observation !== "not_sure" &&
        observation !== "no_immediate_danger" &&
        observation !== "caregiver_unsafe",
    )
    .map(getObservationLabel);

  if (confirmed.length === 0) {
    return "I need emergency help. I am not sure what is happening. The person’s condition may be dangerous. I will answer what I can and follow your instructions.";
  }

  return `I need emergency help. I can observe: ${confirmed.join(
    "; ",
  )}. I do not know the cause. I will follow your instructions.`;
}

export function isFixedSafetyRoute(decision: SafetyDecision): boolean {
  return (
    decision.route === "medical_emergency" ||
    decision.route === "caregiver_danger"
  );
}
