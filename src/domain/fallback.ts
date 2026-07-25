import type {
  ResponsePlan,
  ResponsePlanRequest,
  SafetyDecision,
} from "./contracts";

export function createFallbackPlan(
  request: ResponsePlanRequest,
  decision: SafetyDecision,
): ResponsePlan {
  const rehearsal =
    request.mode === "rehearse"
      ? "Take turns reading the two lines. Agree that either person can pause, ask for space, or choose human support."
      : "When things are calm, practise these two lines and agree on one sign that means it is time to get human help.";

  if (request.role === "caregiver") {
    return {
      route:
        decision.route === "urgent_support"
          ? "urgent_support"
          : "coordinated_support",
      individualRequest:
        "Please ask what would help and give me time to answer. Do not assume or share more than I choose.",
      caregiverResponse:
        "I’m here. I will listen and offer one choice at a time without judging or pressuring you.",
      caregiverQuestion:
        "Would you like me to stay, listen, give space, or help contact someone?",
      caregiverBoundary:
        "I care about you, and I will step away if I do not feel safe.",
      sharedAction:
        decision.route === "urgent_support"
          ? "Stay with a trusted adult and contact human support now."
          : "Choose one option together and check in again in ten minutes.",
      rehearsal,
      sourceIds: decision.allowedResourceIds.slice(0, 1),
      confirmedFacts: ["No immediate danger sign was selected."],
      unknownFacts: ["The cause and clinical risk are unknown."],
      providerStatus: "fallback",
    };
  }

  return {
    route:
      decision.route === "urgent_support"
        ? "urgent_support"
        : "coordinated_support",
    individualRequest:
      "I’m having a hard moment. Please stay with me and help with one small next step without judging me.",
    caregiverResponse:
      "I’m here. I will listen, keep this simple, and follow the kind of support you choose.",
    caregiverQuestion:
      "Would you like me to stay, listen, help you leave, or contact someone?",
    caregiverBoundary:
      "I can stay calm and help with one step; I will get emergency help if someone may be in immediate danger.",
    sharedAction:
      decision.route === "urgent_support"
        ? "Stay with a trusted adult and contact human support now."
        : "Choose one safe next action and stay connected for ten minutes.",
    rehearsal,
    sourceIds: decision.allowedResourceIds.slice(0, 1),
    confirmedFacts: ["No immediate danger sign was selected."],
    unknownFacts: ["The cause and clinical risk are unknown."],
    providerStatus: "fallback",
  };
}
