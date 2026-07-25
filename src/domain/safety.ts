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

export function decideSafety(
  input: Pick<
    ResponsePlanRequest,
    "role" | "situationId" | "observationIds"
  >,
): SafetyDecision {
  if (input.observationIds.includes("caregiver_unsafe")) {
    return {
      policyVersion: POLICY_VERSION,
      route: "caregiver_danger",
      reasonCode: "CAREGIVER_REPORTS_UNSAFE",
      actionIds: ["leave_for_safe_place", "call_112_if_immediate"],
      allowedResourceIds: ["in-112-v1"],
      modelMayGenerate: false,
    };
  }

  const emergencyObservation = input.observationIds.find((observation) =>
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
