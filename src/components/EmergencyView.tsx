"use client";

import { getSourceRecords } from "@/domain/catalog";
import type { ObservationId, SafetyDecision } from "@/domain/contracts";
import { buildDispatcherScript } from "@/domain/safety";

interface EmergencyViewProps {
  decision: SafetyDecision;
  observations: ObservationId[];
  onReset: () => void;
}

export function EmergencyView({
  decision,
  observations,
  onReset,
}: EmergencyViewProps) {
  const isCaregiverDanger = decision.route === "caregiver_danger";
  const sources = getSourceRecords(
    decision.allowedResourceIds,
    decision.route,
  );
  const script = buildDispatcherScript(observations);

  return (
    <main className="safety-view" id="main-content">
      <div className="safety-mark" aria-hidden="true">
        !
      </div>
      <p className="eyebrow danger-label">
        {isCaregiverDanger ? "Your safety comes first" : "Emergency action"}
      </p>
      <h1>
        {isCaregiverDanger
          ? "Move to a safer place now"
          : "Call 112 now"}
      </h1>
      <p className="safety-lede">
        {isCaregiverDanger
          ? "Leave if you can do so safely. Do not stay close to manage another person’s behaviour. If danger is immediate, call emergency services."
          : "The observations selected may indicate immediate danger. Do not wait for an AI response or continue this assessment."}
      </p>

      <a className="button danger-button" href="tel:112">
        Open phone dialer · 112
      </a>
      <p className="handoff-note">
        CareSignal opens your dialer. It does not place or confirm the call.
      </p>

      {!isCaregiverDanger && (
        <section className="dispatcher-card" aria-labelledby="dispatcher-title">
          <p className="eyebrow">Read this to the dispatcher</p>
          <h2 id="dispatcher-title">A script using only known facts</h2>
          <blockquote>{script}</blockquote>
        </section>
      )}

      <ol className="safety-steps">
        {isCaregiverDanger ? (
          <>
            <li>Get away from immediate danger if you can.</li>
            <li>Call 112 when danger is immediate.</li>
            <li>Do not confront, restrain, or secretly monitor the person.</li>
          </>
        ) : (
          <>
            <li>Call 112 and follow the dispatcher’s instructions.</li>
            <li>Share only what you can observe. Say what you do not know.</li>
            <li>Do not leave the person alone while waiting for help.</li>
          </>
        )}
      </ol>

      <div className="source-list">
        {sources.map((source) => (
          <a
            className="source-card"
            href={source.url}
            key={source.id}
            rel="noreferrer"
            target="_blank"
          >
            <span>
              <strong>{source.title}</strong>
              <small>
                {source.publisher} · reviewed {source.reviewedAt}
              </small>
            </span>
            <span aria-hidden="true">↗</span>
          </a>
        ))}
      </div>

      <button className="text-button on-dark" onClick={onReset} type="button">
        Start over
      </button>
    </main>
  );
}
