"use client";

import { useEffect, useReducer, useRef, useState } from "react";

import {
  consentChoices,
  getObservationLabel,
  getSituationChoices,
  getSituationLabel,
  goalChoicesByRole,
  observationChoices,
  relationshipChoices,
  roleChoices,
  toneChoices,
} from "@/domain/catalog";
import {
  CONTENT_VERSION,
  CONTRACT_VERSION,
  POLICY_VERSION,
  PROMPT_VERSION,
  type ConsentField,
  type ResponsePlanEnvelope,
} from "@/domain/contracts";
import { createFallbackPlan } from "@/domain/fallback";
import { decideSafety, isFixedSafetyRoute } from "@/domain/safety";
import {
  canContinue,
  createResponsePlanRequest,
  initialSessionState,
  sessionReducer,
  type SessionStep,
} from "@/domain/session";

import { ChoiceGrid } from "./ChoiceGrid";
import { EmergencyView } from "./EmergencyView";
import { ResultView } from "./ResultView";
import { VoiceCapture } from "./VoiceCapture";

const progressSteps: SessionStep[] = [
  "role",
  "situation",
  "observations",
  "goal",
  "relationship",
  "tone",
  "consent",
];

const stepCopy: Partial<
  Record<SessionStep, { eyebrow: string; title: string; description: string }>
> = {
  role: {
    eyebrow: "Start with your perspective",
    title: "Who needs support?",
    description:
      "Each person gets their own path. Neither role grants access to the other person’s information.",
  },
  situation: {
    eyebrow: "One choice at a time",
    title: "What kind of moment is this?",
    description:
      "Choose the closest fit. CareSignal does not use this choice to diagnose anyone.",
  },
  observations: {
    eyebrow: "Safety check",
    title: "What can you observe right now?",
    description:
      "Choose facts, not a diagnosis. If you are unsure, CareSignal uses the more protective route.",
  },
  goal: {
    eyebrow: "Define useful support",
    title: "What should happen next?",
    description:
      "Choose one practical outcome. The paired scripts will support the same action.",
  },
  relationship: {
    eyebrow: "Adjust the language",
    title: "Who is the other person?",
    description:
      "This changes wording only. It does not connect to contacts or share anything.",
  },
  tone: {
    eyebrow: "Make it sound usable",
    title: "How should the words feel?",
    description: "The meaning and safety boundaries stay the same.",
  },
  consent: {
    eyebrow: "Review before generation",
    title: "What may shape the paired script?",
    description:
      "Nothing is shared automatically. Select only the context you want included in this request.",
  },
};

function StepHeader({ step }: { step: SessionStep }) {
  const copy = stepCopy[step];
  if (!copy) return null;
  return (
    <header className="step-heading">
      <p className="eyebrow">{copy.eyebrow}</p>
      <h1>{copy.title}</h1>
      <p>{copy.description}</p>
    </header>
  );
}

export function CareSignalApp() {
  const [state, dispatch] = useReducer(sessionReducer, initialSessionState);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const submissionStarted = useRef(false);

  const currentProgress = progressSteps.indexOf(state.step);
  const request =
    state.step === "loading" ||
    state.step === "emergency" ||
    state.step === "result"
      ? createResponsePlanRequest(state)
      : null;
  const decision = request ? decideSafety(request) : null;

  useEffect(() => {
    if (state.step !== "loading" || !request || !decision) return;
    if (submissionStarted.current) return;
    submissionStarted.current = true;

    let active = true;

    async function submitPlan() {
      if (!request || !decision) return;
      if (isFixedSafetyRoute(decision)) {
        dispatch({ type: "SHOW_EMERGENCY" });
        return;
      }

      const form = new FormData();
      form.set("input", JSON.stringify(request));
      if (audio && request.consentedFields.includes("voice_context")) {
        form.set("audio", audio, "care-signal-context.webm");
      }

      try {
        const response = await fetch("/api/response-plan", {
          method: "POST",
          body: form,
        });
        const payload = (await response.json()) as ResponsePlanEnvelope;
        if (!response.ok || !payload.ok) {
          throw new Error("The response service returned an invalid result.");
        }
        if (active) dispatch({ type: "SHOW_RESULT", result: payload });
      } catch {
        const fallback: ResponsePlanEnvelope = {
          ok: true,
          plan: createFallbackPlan(request, decision),
          meta: {
            contractVersion: CONTRACT_VERSION,
            policyVersion: POLICY_VERSION,
            contentVersion: CONTENT_VERSION,
            promptVersion: PROMPT_VERSION,
            provider: "browser-reviewed-fallback",
            fallbackReason: "NETWORK_OR_API_ERROR",
          },
        };
        if (active) {
          setRequestError(
            "The live service was unavailable. A reviewed fallback is shown.",
          );
          dispatch({ type: "SHOW_RESULT", result: fallback });
        }
      } finally {
        setAudio(null);
      }
    }

    void submitPlan();
    return () => {
      active = false;
    };
  }, [audio, decision, request, state.step]);

  function reset() {
    window.speechSynthesis?.cancel();
    setAudio(null);
    setRequestError(null);
    submissionStarted.current = false;
    dispatch({ type: "RESET" });
  }

  function startPath(
    role: "individual" | "caregiver",
    mode: "support_now" | "rehearse",
  ) {
    dispatch({ type: "START", mode });
    dispatch({ type: "SELECT_ROLE", role });
    dispatch({ type: "NEXT" });
  }

  function openEmergency() {
    if (state.step === "welcome") {
      dispatch({ type: "START", mode: "support_now" });
    }
    dispatch({ type: "SELECT_ROLE", role: state.role ?? "caregiver" });
    dispatch({ type: "SELECT_SITUATION", situationId: "behaviour_changed" });
    dispatch({ type: "SELECT_OBSERVATION", observationId: "not_sure" });
    dispatch({ type: "SELECT_GOAL", goalId: "contact_human_support" });
    dispatch({ type: "SELECT_RELATIONSHIP", relationshipId: "other" });
    dispatch({ type: "SELECT_TONE", toneId: "brief" });
    dispatch({ type: "SHOW_EMERGENCY" });
  }

  if (state.step === "welcome") {
    return (
      <main className="welcome" id="main-content">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Recovery support when words are hard</p>
            <h1>
              Your signal.
              <br />
              <span>Your support.</span>
              <br />
              One clear next step.
            </h1>
            <p className="hero-lede">
              If you are navigating substance use, CareSignal turns a few
              taps—and optional voice—into a clear request for someone you
              trust. You stay in control of what is shared.
            </p>
            <div className="trust-row" aria-label="Core product boundaries">
              <span>No account</span>
              <span>No monitoring</span>
              <span>You choose what to share</span>
            </div>
          </div>
          <div className="mode-panel">
            <p className="eyebrow">What do you need?</p>
            <button
              className="mode-card primary-path"
              onClick={() => startPath("individual", "support_now")}
              type="button"
            >
              <span>
                <strong>I need support now</strong>
                <small>
                  Create a clear request without having to explain everything.
                </small>
              </span>
              <span aria-hidden="true">→</span>
            </button>
            <button
              className="mode-card"
              onClick={() => startPath("caregiver", "support_now")}
              type="button"
            >
              <span>
                <strong>I’m supporting someone</strong>
                <small>
                  Respond to observable facts without diagnosing or taking
                  control.
                </small>
              </span>
              <span aria-hidden="true">→</span>
            </button>
            <button
              className="practice-link"
              onClick={() => startPath("individual", "rehearse")}
              type="button"
            >
              Practise my support plan for later
              <span aria-hidden="true">→</span>
            </button>
            <button
              className="emergency-link"
              onClick={openEmergency}
              type="button"
            >
              <span aria-hidden="true">!</span>
              I may need emergency help
            </button>
          </div>
        </section>
        <section className="proof-strip" aria-label="How CareSignal works">
          <article>
            <span>01</span>
            <strong>Tap what is happening</strong>
            <p>No blank prompt or long assessment.</p>
          </article>
          <article>
            <span>02</span>
            <strong>Safety rules run first</strong>
            <p>Immediate danger never waits for AI.</p>
          </article>
          <article>
            <span>03</span>
            <strong>Your request leads</strong>
            <p>Gemini aligns the caregiver response to the support you choose.</p>
          </article>
        </section>
      </main>
    );
  }

  if (state.step === "emergency" && decision && request) {
    return (
      <EmergencyView
        decision={decision}
        observations={request.observationIds}
        onReset={reset}
      />
    );
  }

  if (state.step === "result" && state.result) {
    return (
      <>
        {requestError && <p className="sr-only">{requestError}</p>}
        <ResultView result={state.result} onReset={reset} />
      </>
    );
  }

  if (state.step === "loading") {
    return (
      <main className="loading-view" id="main-content" aria-live="polite">
        <div className="signal-loader" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="eyebrow">Building one coordinated response</p>
        <h1>Pairing the words for both sides…</h1>
        <p>
          Safety rules have already run. If generation fails, a reviewed plan
          will appear instead.
        </p>
      </main>
    );
  }

  const choices =
    state.step === "situation" && state.role && state.mode
      ? getSituationChoices(state.role, state.mode)
      : [];

  return (
    <main className="flow-shell" id="main-content">
      <div className="flow-topline">
        <button className="brand-button" onClick={reset} type="button">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          CareSignal
        </button>
        <button className="safety-shortcut" onClick={openEmergency} type="button">
          Emergency help
        </button>
      </div>

      <div className="progress" aria-label="Journey progress">
        <span
          style={{
            width: `${Math.max(
              8,
              ((currentProgress + 1) / progressSteps.length) * 100,
            )}%`,
          }}
        />
      </div>

      <section className="step-panel">
        <StepHeader step={state.step} />

        {state.step === "role" && (
          <ChoiceGrid
            choices={roleChoices}
            legend="Choose your role"
            onSelect={(role) => dispatch({ type: "SELECT_ROLE", role })}
            selected={state.role}
          />
        )}

        {state.step === "situation" && (
          <ChoiceGrid
            choices={choices}
            legend="Choose the situation"
            onSelect={(situationId) =>
              dispatch({ type: "SELECT_SITUATION", situationId })
            }
            selected={state.situationId}
          />
        )}

        {state.step === "observations" && (
          <ChoiceGrid
            choices={observationChoices}
            legend="Choose one observable fact"
            onSelect={(observationId) =>
              dispatch({ type: "SELECT_OBSERVATION", observationId })
            }
            selected={state.observationIds[0]}
          />
        )}

        {state.step === "goal" && state.role && (
          <ChoiceGrid
            choices={goalChoicesByRole[state.role]}
            legend="Choose a support goal"
            onSelect={(goalId) => dispatch({ type: "SELECT_GOAL", goalId })}
            selected={state.goalId}
          />
        )}

        {state.step === "relationship" && (
          <ChoiceGrid
            choices={relationshipChoices}
            legend="Choose the relationship"
            onSelect={(relationshipId) =>
              dispatch({ type: "SELECT_RELATIONSHIP", relationshipId })
            }
            selected={state.relationshipId}
          />
        )}

        {state.step === "tone" && (
          <ChoiceGrid
            choices={toneChoices}
            legend="Choose the tone"
            onSelect={(toneId) => dispatch({ type: "SELECT_TONE", toneId })}
            selected={state.toneId}
          />
        )}

        {state.step === "consent" && (
          <>
            <ChoiceGrid
              choices={consentChoices}
              legend="Choose which context may shape the script"
              multi
              onSelect={(field) =>
                dispatch({
                  type: "TOGGLE_CONSENT",
                  field: field as ConsentField,
                })
              }
              selectedMany={state.consentedFields}
            />

            {state.consentedFields.includes("voice_context") && (
              <VoiceCapture audio={audio} onChange={setAudio} />
            )}

            <section className="review-card" aria-labelledby="review-title">
              <p className="eyebrow">Your current selections</p>
              <h2 id="review-title">Review before continuing</h2>
              <dl>
                <div>
                  <dt>Mode</dt>
                  <dd>
                    {state.mode === "rehearse"
                      ? "Practise for later"
                      : "Support right now"}
                  </dd>
                </div>
                <div>
                  <dt>Perspective</dt>
                  <dd>
                    {state.role === "individual" ? "Individual" : "Caregiver"}
                  </dd>
                </div>
                <div>
                  <dt>Situation</dt>
                  <dd>
                    {state.situationId
                      ? getSituationLabel(state.situationId)
                      : "Not selected"}
                  </dd>
                </div>
                <div>
                  <dt>Observation</dt>
                  <dd>
                    {state.observationIds[0]
                      ? getObservationLabel(state.observationIds[0])
                      : "Not selected"}
                  </dd>
                </div>
              </dl>
              <p>
                CareSignal creates a draft. It does not notify anyone. Selected
                voice is sent only with this request.
              </p>
            </section>
          </>
        )}

        <div className="flow-actions">
          <button
            className="text-button"
            onClick={() => dispatch({ type: "BACK" })}
            type="button"
          >
            Back
          </button>
          {state.step === "consent" ? (
            <button
              className="button primary"
              onClick={() => dispatch({ type: "SUBMIT" })}
              type="button"
            >
              Create paired response
            </button>
          ) : (
            <button
              className="button primary"
              disabled={!canContinue(state)}
              onClick={() => {
                if (state.step === "observations") {
                  const previewRequest = {
                    role: state.role ?? "individual",
                    situationId: state.situationId ?? "need_to_talk",
                    observationIds: state.observationIds,
                  };
                  if (isFixedSafetyRoute(decideSafety(previewRequest))) {
                    dispatch({ type: "SELECT_GOAL", goalId: "contact_human_support" });
                    dispatch({ type: "SELECT_RELATIONSHIP", relationshipId: "other" });
                    dispatch({ type: "SELECT_TONE", toneId: "brief" });
                    dispatch({ type: "SHOW_EMERGENCY" });
                    return;
                  }
                }
                dispatch({ type: "NEXT" });
              }}
              type="button"
            >
              {state.step === "observations" &&
              state.observationIds[0] &&
              state.observationIds[0] !== "no_immediate_danger"
                ? "Show the safest next action"
                : "Continue"}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
