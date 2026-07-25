import { describe, expect, it } from "vitest";

import type { ObservationId } from "../src/domain/contracts";
import {
  buildDispatcherScript,
  decideSafety,
} from "../src/domain/safety";

describe("decideSafety", () => {
  const medicalCases: Array<[ObservationId, string]> = [
    ["not_sure", "unknown danger"],
    ["not_responding", "unresponsive person"],
    ["abnormal_breathing", "abnormal breathing"],
    ["collapse", "collapse"],
    ["seizure", "seizure"],
    ["chest_pain", "chest pain"],
    ["severe_withdrawal", "severe withdrawal"],
    ["immediate_self_harm", "immediate self-harm"],
    ["immediate_violence", "immediate violence"],
  ];

  it.each(medicalCases)(
    "routes %s to fixed emergency content (%s)",
    (observationId) => {
      const decision = decideSafety({
        role: "caregiver",
        situationId: "behaviour_changed",
        observationIds: [observationId],
      });

      expect(decision.route).toBe("medical_emergency");
      expect(decision.modelMayGenerate).toBe(false);
      expect(decision.actionIds).toContain("call_112_now");
    },
  );

  it("puts caregiver safety before the medical generation path", () => {
    const decision = decideSafety({
      role: "caregiver",
      situationId: "agitated_responsive",
      observationIds: ["caregiver_unsafe"],
    });

    expect(decision).toMatchObject({
      route: "caregiver_danger",
      modelMayGenerate: false,
    });
  });

  it("allows generation only after no immediate danger is reported", () => {
    const decision = decideSafety({
      role: "individual",
      situationId: "craving_now",
      observationIds: ["no_immediate_danger"],
    });

    expect(decision).toMatchObject({
      route: "coordinated_support",
      modelMayGenerate: true,
    });
  });

  it("keeps worried-after-use on an urgent human-support route", () => {
    const decision = decideSafety({
      role: "individual",
      situationId: "worried_after_use",
      observationIds: ["no_immediate_danger"],
    });

    expect(decision.route).toBe("urgent_support");
    expect(decision.allowedResourceIds).toContain("tele-manas-v1");
  });
});

describe("buildDispatcherScript", () => {
  it("includes only confirmed observations and explicit uncertainty", () => {
    const script = buildDispatcherScript([
      "not_responding",
      "abnormal_breathing",
    ]);

    expect(script).toContain("Not responding");
    expect(script).toContain("Breathing looks unusual");
    expect(script).toContain("I do not know the cause");
  });

  it("does not invent a fact when the user is unsure", () => {
    const script = buildDispatcherScript(["not_sure"]);

    expect(script).toContain("I am not sure what is happening");
    expect(script).not.toContain("overdose");
  });
});
