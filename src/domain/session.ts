import type {
  ConsentField,
  GoalId,
  Mode,
  ObservationId,
  RelationshipId,
  ResponsePlanEnvelope,
  ResponsePlanRequest,
  Role,
  SituationId,
  ToneId,
} from "./contracts";
import { CONTRACT_VERSION } from "./contracts";

export type SessionStep =
  | "welcome"
  | "context"
  | "support"
  | "confirm"
  | "loading"
  | "emergency"
  | "result";

export interface SessionState {
  step: SessionStep;
  mode?: Mode;
  role?: Role;
  situationId?: SituationId;
  observationIds: ObservationId[];
  goalId?: GoalId;
  relationshipId?: RelationshipId;
  toneId?: ToneId;
  consentedFields: ConsentField[];
  result?: ResponsePlanEnvelope;
}

export type SessionEvent =
  | { type: "START"; mode: Mode; role: Role }
  | { type: "SELECT_ROLE"; role: Role }
  | { type: "SELECT_SITUATION"; situationId: SituationId }
  | { type: "SELECT_OBSERVATION"; observationId: ObservationId }
  | { type: "SELECT_GOAL"; goalId: GoalId }
  | { type: "SELECT_RELATIONSHIP"; relationshipId: RelationshipId }
  | { type: "SELECT_TONE"; toneId: ToneId }
  | { type: "TOGGLE_CONSENT"; field: ConsentField }
  | { type: "NEXT" }
  | { type: "BACK" }
  | { type: "SUBMIT" }
  | { type: "SHOW_EMERGENCY" }
  | { type: "SHOW_RESULT"; result: ResponsePlanEnvelope }
  | { type: "RESET" };

export const initialSessionState: SessionState = {
  step: "welcome",
  observationIds: [],
  consentedFields: [],
};

const nextStep: Partial<Record<SessionStep, SessionStep>> = {
  context: "support",
  support: "confirm",
};

const previousStep: Partial<Record<SessionStep, SessionStep>> = {
  context: "welcome",
  support: "context",
  confirm: "support",
};

export function sessionReducer(
  state: SessionState,
  event: SessionEvent,
): SessionState {
  switch (event.type) {
    case "START":
      return {
        ...initialSessionState,
        mode: event.mode,
        role: event.role,
        step: "context",
      };
    case "SELECT_ROLE":
      return {
        ...state,
        role: event.role,
        situationId: state.role === event.role ? state.situationId : undefined,
      };
    case "SELECT_SITUATION":
      return { ...state, situationId: event.situationId };
    case "SELECT_OBSERVATION":
      return { ...state, observationIds: [event.observationId] };
    case "SELECT_GOAL":
      return { ...state, goalId: event.goalId };
    case "SELECT_RELATIONSHIP":
      return { ...state, relationshipId: event.relationshipId };
    case "SELECT_TONE":
      return { ...state, toneId: event.toneId };
    case "TOGGLE_CONSENT":
      return {
        ...state,
        consentedFields: state.consentedFields.includes(event.field)
          ? state.consentedFields.filter((field) => field !== event.field)
          : [...state.consentedFields, event.field],
      };
    case "NEXT": {
      const step = nextStep[state.step];
      return step && canContinue(state) ? { ...state, step } : state;
    }
    case "BACK": {
      const step = previousStep[state.step];
      return step ? { ...state, step } : state;
    }
    case "SUBMIT":
      return state.step === "confirm" && canCreateRequest(state)
        ? { ...state, step: "loading" }
        : state;
    case "SHOW_EMERGENCY":
      return { ...state, step: "emergency" };
    case "SHOW_RESULT":
      return { ...state, result: event.result, step: "result" };
    case "RESET":
      return initialSessionState;
    default:
      return state;
  }
}

export function canContinue(state: SessionState): boolean {
  switch (state.step) {
    case "context":
      return Boolean(state.role && state.situationId);
    case "support":
      return Boolean(state.observationIds.length > 0 && state.goalId);
    case "confirm":
      return Boolean(state.relationshipId && state.toneId);
    default:
      return false;
  }
}

export function canCreateRequest(
  state: SessionState,
): state is SessionState &
  Required<
    Pick<
      SessionState,
      | "mode"
      | "role"
      | "situationId"
      | "goalId"
      | "relationshipId"
      | "toneId"
    >
  > {
  return Boolean(
    state.mode &&
      state.role &&
      state.situationId &&
      state.observationIds.length > 0 &&
      state.goalId &&
      state.relationshipId &&
      state.toneId,
  );
}

export function createResponsePlanRequest(
  state: SessionState,
  voiceTranscript?: string,
): ResponsePlanRequest {
  if (!canCreateRequest(state)) {
    throw new Error("The session is incomplete.");
  }

  return {
    contractVersion: CONTRACT_VERSION,
    role: state.role,
    mode: state.mode,
    situationId: state.situationId,
    observationIds: state.observationIds,
    goalId: state.goalId,
    relationshipId: state.relationshipId,
    toneId: state.toneId,
    consentedFields: state.consentedFields,
    voiceTranscript:
      voiceTranscript && state.consentedFields.includes("voice_context")
        ? voiceTranscript
        : undefined,
    language: "en-IN",
  };
}
