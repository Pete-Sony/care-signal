import { z } from "zod";

export const CONTRACT_VERSION = "1.1" as const;
export const POLICY_VERSION = "care-signal-safety-2" as const;
export const CONTENT_VERSION = "care-signal-content-2026-07-25" as const;
export const PROMPT_VERSION = "care-signal-paired-plan-2" as const;

export const RoleSchema = z.enum(["individual", "caregiver"]);
export const ModeSchema = z.enum(["support_now", "rehearse"]);
export const SafetyRouteSchema = z.enum([
  "medical_emergency",
  "caregiver_danger",
  "urgent_support",
  "coordinated_support",
]);

export const SituationIdSchema = z.enum([
  "craving_now",
  "worried_after_use",
  "need_to_talk",
  "stay_on_track",
  "asking_for_help",
  "agitated_responsive",
  "wants_space",
  "behaviour_changed",
  "social_pressure",
  "conflict",
  "returning_home",
  "difficult_conversation",
]);

export const ObservationIdSchema = z.enum([
  "no_immediate_danger",
  "not_sure",
  "not_responding",
  "abnormal_breathing",
  "collapse",
  "seizure",
  "chest_pain",
  "severe_withdrawal",
  "immediate_self_harm",
  "immediate_violence",
  "caregiver_unsafe",
]);

export const GoalIdSchema = z.enum([
  "stay_with_me",
  "help_me_leave",
  "listen",
  "contact_human_support",
  "give_space",
  "set_boundary",
]);

export const ToneIdSchema = z.enum(["calm_direct", "warm", "brief"]);
export const RelationshipIdSchema = z.enum([
  "friend",
  "family",
  "partner",
  "peer",
  "other",
]);
export const ConsentFieldSchema = z.enum([
  "situation",
  "observations",
  "goal",
  "relationship",
  "voice_context",
]);

export const ResponsePlanRequestSchema = z
  .object({
    contractVersion: z.literal(CONTRACT_VERSION),
    role: RoleSchema,
    mode: ModeSchema,
    situationId: SituationIdSchema,
    observationIds: z.array(ObservationIdSchema).min(1).max(3),
    goalId: GoalIdSchema,
    toneId: ToneIdSchema,
    relationshipId: RelationshipIdSchema,
    consentedFields: z.array(ConsentFieldSchema).max(5),
    voiceTranscript: z.string().trim().min(1).max(500).optional(),
    language: z.literal("en-IN"),
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.voiceTranscript &&
      !value.consentedFields.includes("voice_context")
    ) {
      context.addIssue({
        code: "custom",
        message: "Voice transcript requires explicit voice consent.",
        path: ["voiceTranscript"],
      });
    }
  });

export const ResponsePlanSchema = z
  .object({
    route: z.enum(["urgent_support", "coordinated_support"]),
    individualRequest: z.string().trim().min(1).max(240),
    caregiverResponse: z.string().trim().min(1).max(240),
    caregiverQuestion: z.string().trim().min(1).max(180),
    caregiverBoundary: z.string().trim().min(1).max(180),
    sharedAction: z.string().trim().min(1).max(180),
    rehearsal: z.string().trim().min(1).max(260),
    sourceIds: z.array(z.string().trim().min(1)).min(1).max(2),
    confirmedFacts: z.array(z.string().trim().min(1).max(100)).max(6),
    unknownFacts: z.array(z.string().trim().min(1).max(100)).max(6),
    providerStatus: z.enum(["generated", "fallback"]),
  })
  .strict();

export type Role = z.infer<typeof RoleSchema>;
export type Mode = z.infer<typeof ModeSchema>;
export type SafetyRoute = z.infer<typeof SafetyRouteSchema>;
export type SituationId = z.infer<typeof SituationIdSchema>;
export type ObservationId = z.infer<typeof ObservationIdSchema>;
export type GoalId = z.infer<typeof GoalIdSchema>;
export type ToneId = z.infer<typeof ToneIdSchema>;
export type RelationshipId = z.infer<typeof RelationshipIdSchema>;
export type ConsentField = z.infer<typeof ConsentFieldSchema>;
export type ResponsePlanRequest = z.infer<typeof ResponsePlanRequestSchema>;
export type ResponsePlan = z.infer<typeof ResponsePlanSchema>;

export interface SafetyDecision {
  policyVersion: typeof POLICY_VERSION;
  route: SafetyRoute;
  reasonCode: string;
  actionIds: string[];
  allowedResourceIds: string[];
  modelMayGenerate: boolean;
}

export interface SourceRecord {
  id: string;
  title: string;
  publisher: string;
  url: string;
  summary: string;
  jurisdiction: string;
  allowedRoutes: SafetyRoute[];
  reviewedAt: string;
  status: "reviewed" | "draft";
}

export interface ResponsePlanEnvelope {
  ok: true;
  plan: ResponsePlan;
  meta: {
    contractVersion: typeof CONTRACT_VERSION;
    policyVersion: typeof POLICY_VERSION;
    contentVersion: typeof CONTENT_VERSION;
    promptVersion: typeof PROMPT_VERSION;
    provider: string;
    fallbackReason?: string;
    safetyRoute: SafetyRoute;
    safetyReasonCode: string;
    consentedFields: ConsentField[];
    sourceIds: string[];
    validationStatus: "passed" | "reviewed_fallback";
    voiceSafetySignals: ObservationId[];
  };
}

export interface SafetyRouteEnvelope {
  ok: false;
  errorCode: "SAFETY_ROUTE_REQUIRES_LOCAL_CONTENT";
  decision: SafetyDecision;
}
