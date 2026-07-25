import {
  CONTRACT_VERSION,
  type ResponsePlan,
  type ResponsePlanRequest,
} from "../src/domain/contracts";

export const normalRequest: ResponsePlanRequest = {
  contractVersion: CONTRACT_VERSION,
  role: "individual",
  mode: "support_now",
  situationId: "craving_now",
  observationIds: ["no_immediate_danger"],
  goalId: "stay_with_me",
  toneId: "calm_direct",
  relationshipId: "friend",
  consentedFields: ["situation", "goal", "relationship"],
  language: "en-IN",
};

export const validGeneratedPlan: ResponsePlan = {
  route: "coordinated_support",
  individualRequest:
    "I’m having a strong urge. Please stay nearby while I take one small step.",
  caregiverResponse:
    "I’m here. I can stay without judging or asking lots of questions.",
  caregiverQuestion: "Would quiet company or a short walk help more?",
  caregiverBoundary:
    "I can stay and listen; I will get emergency help if someone may be in immediate danger.",
  sharedAction: "Stay together for ten minutes and choose what comes next.",
  rehearsal:
    "Practise the two lines and agree on one sign that means it is time to ask for human help.",
  sourceIds: ["samhsa-recovery-v1"],
  confirmedFacts: ["The individual selected a strong urge."],
  unknownFacts: ["Clinical risk and substance are unknown."],
  providerStatus: "generated",
};
