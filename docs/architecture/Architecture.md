# CareSignal — Web/PWA Architecture

Status: implementation architecture
Plan: [Implementation Plan](../planning/Implementation-Plan.md)
Engineering standard: [Engineering Standards](../engineering/Engineering-Standards.md)

Shared evidence: [common recovery platform files](../../../resources/files/)

## System boundary

```text
Responsive Next.js PWA
├── zero-typing state machine
├── local deterministic safety policy
├── bundled emergency, source, and fallback content
├── optional foreground MediaRecorder + transcript review
├── browser speech synthesis
└── OS call/copy/share handoffs
                  │
                  │ bounded HTTPS requests
                  ▼
Vercel Firewall: deployment-wide /api quota
                  │
                  ▼
Next.js route handlers
├── byte and schema validation
├── endpoint burst and daily quotas
├── voice transcription endpoint
├── deterministic transcript danger extraction
├── deterministic safety-policy replay
├── consent projection
├── approved-source selection
├── Gemini adapter
├── structured-output validation
├── semantic/consent/source validation
└── deterministic fallback
```

The browser owns immediate presentation. Reviewed application policy owns
safety actions and resources. The server owns provider access and output
validation. Gemini owns only bounded language composition.

## Chosen stack

| Concern | Choice |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Styling | Plain CSS with local design tokens |
| Runtime validation | Zod |
| AI | Vercel AI SDK and AI Gateway with a pinned Google Gemini Flash model |
| Client state | Reducer with explicit typed events |
| Audio | Browser `MediaRecorder`, maximum 15 seconds, reviewed transcript |
| Output | Speech Synthesis, Clipboard, Web Share, and `tel:` |
| Offline | Web manifest, service worker, bundled safety/fallback content |
| Unit/API testing | Vitest |
| Browser testing | Playwright |
| Static quality | TypeScript strict mode and ESLint |

The MVP has no authentication, database, analytics SDK, map SDK, notification
provider, or messaging service.

## Repository shape

```text
src/
├── app/
│   ├── api/response-plan/route.ts
│   ├── api/transcribe/route.ts
│   ├── globals.css
│   ├── layout.tsx
│   ├── manifest.ts
│   └── page.tsx
├── components/
│   ├── CareSignalApp.tsx
│   ├── ChoiceGrid.tsx
│   ├── EmergencyView.tsx
│   ├── ResultView.tsx
│   └── VoiceCapture.tsx
├── domain/
│   ├── catalog.ts
│   ├── contracts.ts
│   ├── fallback.ts
│   ├── safety.ts
│   └── validation.ts
└── server/
    ├── generate-response-plan.ts
    ├── gemini.ts
    └── rate-limit.ts
tests/
├── safety.test.ts
├── validation.test.ts
└── response-plan.test.ts
```

Domain modules do not import React, Next.js, browser APIs, or the provider SDK.

## Runtime sequence

```text
three-stage role/situation + safety/support + consent/confirmation
    -> local safety decision
        -> medical/caregiver danger: fixed local action; zero API calls
        -> optional audio
            -> /api/transcribe validates type, bytes, and duration
            -> Gemini returns transcript only; no safety classification
            -> visible accept/remove review
            -> deterministic phrase rules reconcile with tap answer
            -> conflict requires confirmation and takes safer fixed route
        -> non-emergency reviewed context
            -> POST /api/response-plan
                -> input validation and policy replay
                -> allowed source retrieval
                -> Gemini structured generation
                -> output schema
                -> source + consent + semantic validation
                -> generated plan or deterministic fallback
```

If client and server safety results differ, the more protective fixed route
wins and Gemini is not called.

## Authority boundaries

### Deterministic application code

- assigns medical-emergency, caregiver-danger, urgent-support, or coordinated
  support routes;
- chooses fixed action IDs and allowed source IDs;
- creates dispatcher scripts from selected observable facts;
- chooses deterministic fallbacks;
- enforces consent and handoff state;
- never accepts a model downgrade.

### Gemini

- transcribes optional short user-controlled audio without classifying it;
- adapts tone and relationship language;
- creates compatible individual and caregiver scripts together;
- proposes one question, optional caregiver boundary, and shared action;
- returns allowlisted source IDs only.

Gemini never diagnoses, triages, dispatches, contacts, prescribes, searches the
open web, supplies a new phone number/URL, or asserts external delivery.

## Request and response

```ts
type Role = "individual" | "caregiver";
type Mode = "support_now" | "rehearse";
type SafetyRoute =
  | "medical_emergency"
  | "caregiver_danger"
  | "urgent_support"
  | "coordinated_support";

interface ResponsePlanRequest {
  contractVersion: "1.1";
  role: Role;
  mode: Mode;
  situationId: string;
  observationIds: string[];
  goalId: string;
  toneId: string;
  relationshipId: string;
  consentedFields: string[];
  voiceTranscript?: string;
  language: "en-IN";
}

interface ResponsePlan {
  route: "urgent_support" | "coordinated_support";
  individualRequest: string;
  caregiverResponse: string;
  caregiverQuestion: string;
  caregiverBoundary: string;
  sharedAction: string;
  rehearsal: string;
  sourceIds: string[];
  confirmedFacts: string[];
  unknownFacts: string[];
  providerStatus: "generated" | "fallback";
}
```

The client cannot provide trusted policy decisions, prompts, action text,
resource records, or version metadata.

## Validation

Generation must pass every gate:

```text
schema
  -> route invariant
      -> string and array bounds
          -> allowlisted source IDs
              -> confirmed-fact faithfulness
                  -> consent-field projection
                      -> prohibited-content policy
                          -> paired-script compatibility
```

Any failure discards the complete generated result. Fixed and generated
fragments are never merged into an apparently valid response.

## Audio lifecycle

```text
permission -> visible foreground recording -> local blob
  -> bounded /api/transcribe upload -> visible transcript
  -> deterministic danger extraction -> accept/remove/safer-route confirmation
  -> accepted text in bounded plan request -> discard local audio
```

- Recording stops at 15 seconds, navigation, cancellation, or page background.
- No background recording or persistent audio storage exists.
- Audio is optional; microphone denial preserves the full journey.
- Gemini never determines whether the transcript describes an emergency.
- Audio and transcripts are excluded from application logs and persistence.

## Offline and failure behavior

| Failure | Behavior |
| --- | --- |
| No network | Local emergency route or labelled reviewed fallback |
| Microphone denied | Continue with taps |
| Provider timeout/error | Return deterministic fallback |
| Invalid/unsafe output | Discard it and return fallback |
| Unknown source ID | Discard it and return fallback |
| Speech unavailable | Keep visible text |
| Share cancelled | Return to preview; do not claim sent |
| Unknown/ambiguous danger | Use conservative fixed route |
| Content-version mismatch | Use bundled fixed content; reject generated content |

## Privacy and security

- Vercel OIDC credentials and system instructions remain server-only.
- Request content is not logged.
- Input bytes, MIME, duration, fields, and enums are bounded.
- A deployment-wide Vercel Firewall rule limits `/api/*` to 60 requests per
  minute per IP; endpoint code adds finer burst and daily quotas.
- No database or server-side session exists.
- No location, contacts, notification, camera, or background permission exists.
- The service worker caches only public application assets and reviewed public
  content, never request bodies or generated results.
- Standard telemetry, if enabled later, is limited to request ID, route tag,
  versions, latency, validator code, and fallback status.
- Dependency audit, secret scan, output validation, and client-bundle
  inspection are release gates.

## Testing

- Unit tests cover safety truth tables, source integrity, fallbacks, consent,
  prohibited output, and reducer transitions.
- API tests use a fake provider and test success, timeout, malformed output,
  invented source, prompt injection, and emergency rejection.
- Browser tests cover individual, caregiver, emergency, transcript conflict,
  fallback, microphone denial, share cancellation, keyboard, 200% zoom,
  offline shell, semantics, and 390 × 844 behavior.
- Tests use public functions and observable state. They avoid network calls and
  assertions against private implementation details.

## Deployment

- Deploy the Next.js application and route handler together on Vercel. The
  function uses Vercel's short-lived OIDC token to access AI Gateway, avoiding a
  long-lived production model key.
- Pin Node, dependency, model, prompt, policy, content, and contract versions.
- Support an explicit provider-off demo mode that reports `fallback`.
- Run the 100-request hosted concurrency smoke before release.
- Validate the production URL, offline emergency route, and client bundle
  before claiming deployment readiness.
