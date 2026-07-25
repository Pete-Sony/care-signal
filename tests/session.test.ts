import { describe, expect, it } from "vitest";

import {
  createResponsePlanRequest,
  initialSessionState,
  sessionReducer,
} from "../src/domain/session";

describe("sessionReducer", () => {
  it("moves through explicit observable journey states", () => {
    let state = sessionReducer(initialSessionState, {
      type: "START",
      mode: "support_now",
    });
    state = sessionReducer(state, {
      type: "SELECT_ROLE",
      role: "individual",
    });
    state = sessionReducer(state, { type: "NEXT" });
    state = sessionReducer(state, {
      type: "SELECT_SITUATION",
      situationId: "craving_now",
    });
    state = sessionReducer(state, { type: "NEXT" });

    expect(state.step).toBe("observations");
    expect(state.role).toBe("individual");
    expect(state.situationId).toBe("craving_now");
  });

  it("does not advance without the required selection", () => {
    const state = sessionReducer(
      { ...initialSessionState, step: "role", mode: "support_now" },
      { type: "NEXT" },
    );

    expect(state.step).toBe("role");
  });

  it("reset erases all session context", () => {
    const dirty = {
      ...initialSessionState,
      step: "result" as const,
      mode: "support_now" as const,
      role: "individual" as const,
      observationIds: ["no_immediate_danger" as const],
      consentedFields: ["goal" as const],
    };

    expect(sessionReducer(dirty, { type: "RESET" })).toEqual(
      initialSessionState,
    );
  });

  it("creates the API contract only from a complete session", () => {
    const request = createResponsePlanRequest({
      step: "consent",
      mode: "rehearse",
      role: "caregiver",
      situationId: "difficult_conversation",
      observationIds: ["no_immediate_danger"],
      goalId: "set_boundary",
      relationshipId: "family",
      toneId: "warm",
      consentedFields: ["goal", "relationship"],
    });

    expect(request).toMatchObject({
      contractVersion: "1.0",
      role: "caregiver",
      mode: "rehearse",
      language: "en-IN",
    });
  });
});
