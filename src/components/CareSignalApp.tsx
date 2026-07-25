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
  type Role,
} from "@/domain/contracts";
import { createFallbackPlan } from "@/domain/fallback";
import {
  decideSafety,
  isFixedSafetyRoute,
  reconcileTranscriptSafety,
} from "@/domain/safety";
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
import { VoiceCapture, type VoiceRecording } from "./VoiceCapture";

const progressSteps: SessionStep[] = ["context", "support", "confirm"];

const stepCopy: Partial<
  Record<SessionStep, { eyebrow: string; title: string; description: string }>
> = {
  context: {
    eyebrow: "Step 1 of 3 · Role and situation",
    title: "What is happening?",
    description:
      "Choose the closest fit. CareSignal does not use these choices to diagnose anyone.",
  },
  support: {
    eyebrow: "Step 2 of 3 · Safety and support",
    title: "What matters right now?",
    description:
      "Choose one observable fact and one practical outcome. Uncertainty uses the safer route.",
  },
  confirm: {
    eyebrow: "Step 3 of 3 · Personalize and confirm",
    title: "Review what may shape the plan",
    description:
      "Choose the wording and context. Nothing is shared or sent automatically.",
  },
};

type TranscriptionState = "idle" | "transcribing" | "ready" | "error";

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
  const [recording, setRecording] = useState<VoiceRecording | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [transcriptionState, setTranscriptionState] =
    useState<TranscriptionState>("idle");
  const [voiceAccepted, setVoiceAccepted] = useState(false);
  const [conflictConfirmed, setConflictConfirmed] = useState(false);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const submissionStarted = useRef(false);

  const currentProgress = progressSteps.indexOf(state.step);
  const reviewedTranscript =
    voiceAccepted && transcript ? transcript : undefined;
  const request =
    state.step === "loading" ||
    state.step === "emergency" ||
    state.step === "result"
      ? createResponsePlanRequest(state, reviewedTranscript)
      : null;
  const decision = request ? decideSafety(request) : null;
  const voiceSafety = reconcileTranscriptSafety(
    state.observationIds,
    transcript ?? undefined,
  );

  useEffect(() => {
    if (!recording) return;
    const currentRecording = recording;
    let active = true;

    async function transcribe() {
      setTranscriptionState("transcribing");
      setTranscript(null);
      setVoiceAccepted(false);
      setConflictConfirmed(false);

      const form = new FormData();
      form.set("audio", currentRecording.audio, "care-signal-voice.webm");
      form.set("durationMs", String(currentRecording.durationMs));

      try {
        const response = await fetch("/api/transcribe", {
          method: "POST",
          body: form,
        });
        const payload = (await response.json()) as {
          ok?: boolean;
          transcript?: string;
        };
        if (!response.ok || !payload.ok || !payload.transcript) {
          throw new Error("Transcription failed");
        }
        if (active) {
          setTranscript(payload.transcript);
          setTranscriptionState("ready");
        }
      } catch {
        if (active) setTranscriptionState("error");
      }
    }

    void transcribe();
    return () => {
      active = false;
    };
  }, [recording]);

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
        const plan = createFallbackPlan(request, decision);
        const fallback: ResponsePlanEnvelope = {
          ok: true,
          plan,
          meta: {
            contractVersion: CONTRACT_VERSION,
            policyVersion: POLICY_VERSION,
            contentVersion: CONTENT_VERSION,
            promptVersion: PROMPT_VERSION,
            provider: "browser-reviewed-fallback",
            fallbackReason: "NETWORK_OR_API_ERROR",
            safetyRoute: decision.route,
            safetyReasonCode: decision.reasonCode,
            consentedFields: request.consentedFields,
            sourceIds: plan.sourceIds,
            validationStatus: "reviewed_fallback",
            voiceSafetySignals: voiceSafety.transcriptObservations,
          },
        };
        if (active) {
          setRequestError(
            "The live service was unavailable. A reviewed fallback is shown.",
          );
          dispatch({ type: "SHOW_RESULT", result: fallback });
        }
      }
    }

    void submitPlan();
    return () => {
      active = false;
    };
  }, [decision, request, state.step, voiceSafety.transcriptObservations]);

  function clearVoice() {
    setRecording(null);
    setTranscript(null);
    setTranscriptionState("idle");
    setVoiceAccepted(false);
    setConflictConfirmed(false);
  }

  function reset() {
    window.speechSynthesis?.cancel();
    clearVoice();
    setReviewConfirmed(false);
    setRequestError(null);
    submissionStarted.current = false;
    dispatch({ type: "RESET" });
  }

  function startPath(
    role: Role,
    mode: "support_now" | "rehearse",
  ) {
    dispatch({ type: "START", mode, role });
  }

  function openEmergency() {
    if (state.step === "welcome") {
      dispatch({ type: "START", mode: "support_now", role: "caregiver" });
    }
    dispatch({ type: "SELECT_ROLE", role: state.role ?? "caregiver" });
    dispatch({ type: "SELECT_SITUATION", situationId: "behaviour_changed" });
    dispatch({ type: "SELECT_OBSERVATION", observationId: "not_sure" });
    dispatch({ type: "SELECT_GOAL", goalId: "contact_human_support" });
    dispatch({ type: "SELECT_RELATIONSHIP", relationshipId: "other" });
    dispatch({ type: "SELECT_TONE", toneId: "brief" });
    dispatch({ type: "SHOW_EMERGENCY" });
  }

  function submitReviewedPlan() {
    const candidate = createResponsePlanRequest(
      state,
      voiceAccepted ? transcript ?? undefined : undefined,
    );
    if (isFixedSafetyRoute(decideSafety(candidate))) {
      dispatch({ type: "SHOW_EMERGENCY" });
      return;
    }
    dispatch({ type: "SUBMIT" });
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
              taps—and optional reviewed voice—into a clear request for someone
              you trust. You stay in control of what is used.
            </p>
            <div className="trust-row" aria-label="Core product boundaries">
              <span>No account</span>
              <span>No monitoring</span>
              <span>You choose what to share</span>
            </div>
          </div>
          <div className="mode-panel">
            <p className="eyebrow">Choose a path</p>
            <button
              className="mode-card primary-path"
              onClick={() => startPath("individual", "support_now")}
              type="button"
            >
              <span>
                <strong>I need support now</strong>
                <small>Create a clear request without explaining everything.</small>
              </span>
              <span aria-hidden="true">→</span>
            </button>
            <button
              className="mode-card prevention-path"
              onClick={() => startPath("individual", "rehearse")}
              type="button"
            >
              <span>
                <strong>Build a prevention plan</strong>
                <small>Practise words, support, and boundaries while calm.</small>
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
                <small>Respond to facts without diagnosing or taking control.</small>
              </span>
              <span aria-hidden="true">→</span>
            </button>
            <button className="emergency-link" onClick={openEmergency} type="button">
              <span aria-hidden="true">!</span>
              I may need emergency help
            </button>
          </div>
        </section>
        <section className="proof-strip" aria-label="How CareSignal works">
          <article>
            <span>01</span>
            <strong>Three short stages</strong>
            <p>No blank prompt, account, or long assessment.</p>
          </article>
          <article>
            <span>02</span>
            <strong>Safety rules run first</strong>
            <p>Selected and spoken danger signals never wait for AI.</p>
          </article>
          <article>
            <span>03</span>
            <strong>Your request leads</strong>
            <p>Gemini aligns both scripts to one shared action.</p>
          </article>
        </section>
      </main>
    );
  }

  if (state.step === "emergency" && decision && request) {
    return (
      <EmergencyView
        decision={decision}
        observations={
          reconcileTranscriptSafety(
            request.observationIds,
            request.voiceTranscript,
          ).effectiveObservations
        }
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
          Deterministic safety rules have already run. If generation fails, a
          reviewed plan will appear instead.
        </p>
      </main>
    );
  }

  const situationChoices =
    state.role && state.mode
      ? getSituationChoices(state.role, state.mode)
      : [];
  const voiceNeedsReview = Boolean(recording);
  const voiceReady =
    !voiceNeedsReview ||
    (transcriptionState === "ready" &&
      voiceAccepted &&
      (!voiceSafety.hasConflict || conflictConfirmed));
  const maySubmit =
    state.step === "confirm" &&
    canContinue(state) &&
    reviewConfirmed &&
    voiceReady;
  const selectedObservationDecision =
    state.step === "support" &&
    state.role &&
    state.situationId &&
    state.observationIds.length > 0
      ? decideSafety({
          role: state.role,
          situationId: state.situationId,
          observationIds: state.observationIds,
        })
      : null;
  const supportMayContinue =
    canContinue(state) ||
    Boolean(
      selectedObservationDecision &&
        isFixedSafetyRoute(selectedObservationDecision),
    );

  return (
    <main className="flow-shell" id="main-content">
      <div className="flow-topline">
        <button className="brand-button" onClick={reset} type="button">
          <span className="brand-mark" aria-hidden="true">C</span>
          CareSignal
        </button>
        <button className="safety-shortcut" onClick={openEmergency} type="button">
          Emergency help
        </button>
      </div>

      <div
        aria-label={`Journey progress: step ${currentProgress + 1} of 3`}
        className="progress"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={3}
        aria-valuenow={currentProgress + 1}
      >
        <span style={{ width: `${((currentProgress + 1) / 3) * 100}%` }} />
      </div>

      <section className="step-panel">
        <StepHeader step={state.step} />

        {state.step === "context" && (
          <div className="combined-stage">
            <section aria-labelledby="role-heading">
              <h2 className="substep-title" id="role-heading">Your perspective</h2>
              <ChoiceGrid
                choices={roleChoices}
                legend="Choose your role"
                onSelect={(role) => dispatch({ type: "SELECT_ROLE", role })}
                selected={state.role}
              />
            </section>
            <section aria-labelledby="situation-heading">
              <h2 className="substep-title" id="situation-heading">
                Closest situation
              </h2>
              <ChoiceGrid
                choices={situationChoices}
                legend="Choose the situation"
                onSelect={(situationId) =>
                  dispatch({ type: "SELECT_SITUATION", situationId })
                }
                selected={state.situationId}
              />
            </section>
          </div>
        )}

        {state.step === "support" && state.role && (
          <div className="combined-stage">
            <section aria-labelledby="safety-heading">
              <h2 className="substep-title" id="safety-heading">
                Observable safety
              </h2>
              <ChoiceGrid
                choices={observationChoices}
                legend="Choose one observable fact"
                onSelect={(observationId) =>
                  dispatch({ type: "SELECT_OBSERVATION", observationId })
                }
                selected={state.observationIds[0]}
              />
            </section>
            <section aria-labelledby="goal-heading">
              <h2 className="substep-title" id="goal-heading">
                Desired support
              </h2>
              <ChoiceGrid
                choices={goalChoicesByRole[state.role]}
                legend="Choose a support goal"
                onSelect={(goalId) => dispatch({ type: "SELECT_GOAL", goalId })}
                selected={state.goalId}
              />
            </section>
          </div>
        )}

        {state.step === "confirm" && (
          <div className="combined-stage">
            <section aria-labelledby="relationship-heading">
              <h2 className="substep-title" id="relationship-heading">
                Relationship
              </h2>
              <ChoiceGrid
                choices={relationshipChoices}
                legend="Choose the relationship"
                onSelect={(relationshipId) =>
                  dispatch({ type: "SELECT_RELATIONSHIP", relationshipId })
                }
                selected={state.relationshipId}
              />
            </section>
            <section aria-labelledby="tone-heading">
              <h2 className="substep-title" id="tone-heading">Tone</h2>
              <ChoiceGrid
                choices={toneChoices}
                legend="Choose the tone"
                onSelect={(toneId) => dispatch({ type: "SELECT_TONE", toneId })}
                selected={state.toneId}
              />
            </section>
            <section aria-labelledby="consent-heading">
              <h2 className="substep-title" id="consent-heading">
                Context Gemini may use
              </h2>
              <ChoiceGrid
                choices={consentChoices}
                legend="Choose which context may shape the script"
                multi
                onSelect={(field) => {
                  dispatch({
                    type: "TOGGLE_CONSENT",
                    field: field as ConsentField,
                  });
                  setReviewConfirmed(false);
                  if (field === "voice_context" && state.consentedFields.includes(field)) {
                    clearVoice();
                  }
                }}
                selectedMany={state.consentedFields}
              />
            </section>

            {state.consentedFields.includes("voice_context") && (
              <>
                <VoiceCapture recording={recording} onChange={setRecording} />
                {transcriptionState === "transcribing" && (
                  <p className="inline-notice" role="status">
                    Transcribing for your review. Nothing is sent to plan
                    generation yet.
                  </p>
                )}
                {transcriptionState === "error" && (
                  <section className="transcript-card error-card" role="alert">
                    <h3>Voice could not be transcribed</h3>
                    <p>Remove it and continue with tap choices.</p>
                    <button className="button secondary" onClick={clearVoice} type="button">
                      Remove voice note
                    </button>
                  </section>
                )}
                {transcriptionState === "ready" && transcript && (
                  <section className="transcript-card" aria-labelledby="transcript-title">
                    <p className="eyebrow">Transcript review</p>
                    <h3 id="transcript-title">Check what Gemini transcribed</h3>
                    <blockquote>{transcript}</blockquote>
                    <div className="transcript-safety">
                      <strong>Deterministic safety check:</strong>{" "}
                      {voiceSafety.transcriptObservations.length > 0
                        ? voiceSafety.transcriptObservations
                            .map(getObservationLabel)
                            .join(", ")
                        : "No emergency phrase was matched."}
                    </div>
                    {voiceSafety.hasConflict && (
                      <div className="conflict-alert" role="alert">
                        <strong>Safety answers conflict.</strong>
                        <p>
                          The voice note may describe{" "}
                          {voiceSafety.transcriptObservations
                            .map(getObservationLabel)
                            .join(", ")}
                          , while your tap answer was{" "}
                          {state.observationIds[0]
                            ? getObservationLabel(state.observationIds[0])
                            : "not selected"}
                          . Keeping this note uses the safer emergency route.
                        </p>
                      </div>
                    )}
                    <div className="transcript-actions">
                      <button
                        className="button primary"
                        onClick={() => {
                          setVoiceAccepted(true);
                          setConflictConfirmed(voiceSafety.hasConflict);
                          setReviewConfirmed(false);
                        }}
                        type="button"
                      >
                        {voiceSafety.hasConflict
                          ? "Confirm safer emergency route"
                          : "Accept transcript"}
                      </button>
                      <button className="button secondary" onClick={clearVoice} type="button">
                        Remove voice note
                      </button>
                      <button
                        className="text-button"
                        onClick={() => dispatch({ type: "BACK" })}
                        type="button"
                      >
                        Change safety answer
                      </button>
                    </div>
                    {voiceAccepted && (
                      <p className="acceptance-note" role="status">
                        Transcript accepted. It will be included in the visible
                        consent summary below.
                      </p>
                    )}
                  </section>
                )}
              </>
            )}

            <section className="review-card" aria-labelledby="review-title">
              <p className="eyebrow">Exact generation context</p>
              <h2 id="review-title">What will be sent to Gemini</h2>
              <dl>
                <div>
                  <dt>Mode</dt>
                  <dd>{state.mode === "rehearse" ? "Prevention rehearsal" : "Support now"}</dd>
                </div>
                <div>
                  <dt>Perspective</dt>
                  <dd>{state.role === "individual" ? "Individual" : "Caregiver"}</dd>
                </div>
                <div>
                  <dt>Situation</dt>
                  <dd>
                    {state.consentedFields.includes("situation") && state.situationId
                      ? getSituationLabel(state.situationId)
                      : "Not shared"}
                  </dd>
                </div>
                <div>
                  <dt>Observation</dt>
                  <dd>
                    {state.consentedFields.includes("observations") &&
                    state.observationIds[0]
                      ? getObservationLabel(state.observationIds[0])
                      : "Not shared"}
                  </dd>
                </div>
                <div>
                  <dt>Support goal</dt>
                  <dd>
                    {state.consentedFields.includes("goal")
                      ? "Selected goal shared"
                      : "Not shared"}
                  </dd>
                </div>
                <div>
                  <dt>Voice transcript</dt>
                  <dd>
                    {reviewedTranscript
                      ? reviewedTranscript
                      : "Not shared"}
                  </dd>
                </div>
              </dl>
              <p>
                Safety routing is computed by local rules before generation.
                CareSignal does not notify anyone.
              </p>
              <button
                aria-pressed={reviewConfirmed}
                className="review-confirm"
                disabled={!voiceReady}
                onClick={() => setReviewConfirmed((value) => !value)}
                type="button"
              >
                <span aria-hidden="true">{reviewConfirmed ? "✓" : ""}</span>
                I reviewed what will be sent
              </button>
            </section>
          </div>
        )}

        <div className="flow-actions">
          <button
            className="text-button"
            onClick={() => dispatch({ type: "BACK" })}
            type="button"
          >
            Back
          </button>
          {state.step === "confirm" ? (
            <button
              className="button primary"
              disabled={!maySubmit}
              onClick={submitReviewedPlan}
              type="button"
            >
              {voiceSafety.hasConflict && conflictConfirmed
                ? "Show the safer emergency route"
                : "Create paired response"}
            </button>
          ) : (
            <button
              className="button primary"
              disabled={
                state.step === "support"
                  ? !supportMayContinue
                  : !canContinue(state)
              }
              onClick={() => {
                if (state.step === "support") {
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
              {state.step === "support" &&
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
