"use client";

import { useState } from "react";

import { getSourceRecords } from "@/domain/catalog";
import type {
  ResponsePlan,
  ResponsePlanEnvelope,
} from "@/domain/contracts";

interface ResultViewProps {
  result: ResponsePlanEnvelope;
  onReset: () => void;
}

type HandoffState =
  | "draft"
  | "copied"
  | "share_opened"
  | "returned"
  | "cancelled";

function formatShareText(plan: ResponsePlan): string {
  return [
    "My request:",
    plan.individualRequest,
    "",
    "A response that would help:",
    plan.caregiverResponse,
    plan.caregiverQuestion,
    "",
    "One action we can take:",
    plan.sharedAction,
  ].join("\n");
}

export function ResultView({ result, onReset }: ResultViewProps) {
  const [handoff, setHandoff] = useState<HandoffState>("draft");
  const sources = getSourceRecords(result.plan.sourceIds, result.plan.route);
  const shareText = formatShareText(result.plan);
  const isFallback = result.plan.providerStatus === "fallback";

  function readAloud() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(
      new SpeechSynthesisUtterance(
        `${result.plan.individualRequest} ${result.plan.caregiverResponse} ${result.plan.sharedAction}`,
      ),
    );
  }

  async function copyPlan() {
    await navigator.clipboard.writeText(shareText);
    setHandoff("copied");
  }

  async function sharePlan() {
    if (!navigator.share) {
      await copyPlan();
      return;
    }

    setHandoff("share_opened");
    try {
      await navigator.share({ title: "CareSignal support plan", text: shareText });
      setHandoff("returned");
    } catch (error) {
      setHandoff(
        error instanceof DOMException && error.name === "AbortError"
          ? "cancelled"
          : "draft",
      );
    }
  }

  return (
    <main className="result-view" id="main-content">
      <header className="result-header">
        <div>
          <p className="eyebrow">Your coordinated response</p>
          <h1>Words for both sides</h1>
        </div>
        <span className={`status-chip ${isFallback ? "reviewed" : "success"}`}>
          {isFallback ? "Reviewed fallback" : "Gemini generated"}
        </span>
      </header>

      {isFallback && (
        <p className="fallback-notice" role="status">
          CareSignal could not create a reliable personalized response. Your
          selections are still here, so this reviewed support plan is shown
          instead.
        </p>
      )}

      <section className="paired-grid" aria-label="Paired communication plan">
        <article className="script-card individual-script">
          <p className="eyebrow">Individual can say</p>
          <blockquote>{result.plan.individualRequest}</blockquote>
        </article>
        <article className="script-card caregiver-script">
          <p className="eyebrow">Caregiver can say</p>
          <blockquote>{result.plan.caregiverResponse}</blockquote>
          <p className="question-line">{result.plan.caregiverQuestion}</p>
          {result.plan.caregiverBoundary && (
            <p className="boundary-line">
              <strong>Boundary:</strong> {result.plan.caregiverBoundary}
            </p>
          )}
        </article>
      </section>

      <section className="shared-action" aria-labelledby="shared-action-title">
        <span className="step-number">1</span>
        <div>
          <p className="eyebrow">One shared next action</p>
          <h2 id="shared-action-title">{result.plan.sharedAction}</h2>
        </div>
      </section>

      <div className="result-actions">
        <button className="button primary" onClick={readAloud} type="button">
          Listen to this plan
        </button>
        <button className="button secondary" onClick={sharePlan} type="button">
          Review and share
        </button>
        <button className="text-button" onClick={copyPlan} type="button">
          Copy text
        </button>
      </div>

      {handoff !== "draft" && (
        <p className="handoff-status" role="status">
          {handoff === "copied" &&
            "Copied. CareSignal cannot know what happens after you paste it."}
          {handoff === "share_opened" && "The operating-system share sheet is open."}
          {handoff === "returned" &&
            "Returned from the share sheet. CareSignal does not know whether anything was sent."}
          {handoff === "cancelled" &&
            "Sharing was cancelled. Your plan remains here."}
        </p>
      )}

      <section className="rehearsal-card" aria-labelledby="rehearsal-title">
        <p className="eyebrow">Prevention · practise while calm</p>
        <h2 id="rehearsal-title">Try this before a similar moment</h2>
        <p>{result.plan.rehearsal}</p>
      </section>

      <section aria-labelledby="sources-title">
        <div className="section-heading compact">
          <div>
            <p className="eyebrow">Reviewed education</p>
            <h2 id="sources-title">Why this action</h2>
          </div>
          <span>Sources are selected from a fixed registry</span>
        </div>
        <div className="source-list">
          {sources.map((source) => (
            <a
              className="source-card light"
              href={source.url}
              key={source.id}
              rel="noreferrer"
              target="_blank"
            >
              <span>
                <strong>{source.title}</strong>
                <small>
                  {source.publisher} · {source.jurisdiction} · reviewed{" "}
                  {source.reviewedAt}
                </small>
                <em>{source.summary}</em>
              </span>
              <span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </section>

      <details className="limitations">
        <summary>What CareSignal does not know</summary>
        <ul>
          {result.plan.unknownFacts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
        <p>
          This is a communication draft, not medical advice or confirmation
          that another person received it.
        </p>
      </details>

      <button className="text-button" onClick={onReset} type="button">
        Erase this session and start over
      </button>
    </main>
  );
}
