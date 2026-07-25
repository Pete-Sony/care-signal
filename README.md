# CareSignal

CareSignal is a responsive, installable recovery-support web app for an
individual navigating substance use and a trusted caregiver. The individual
leads: a few taps and optional voice become a clear support request, a
compatible caregiver response, and one shared next action.

**Implementation:** complete competition MVP

**Production locale:** India reference configuration with 112

**Current live-AI gate:** production AI Gateway is configured with Vercel OIDC,
but the Vercel team must add a payment card before Gateway will service Gemini
requests. Until then, the reviewed fallback is shown honestly.

## Problem statement

> Design and build a multi-modal, GenAI-powered recovery and prevention
> platform that supports individuals navigating substance use disorders and
> their caregivers. The solution must utilize generative AI as a core engine to
> provide zero-typing interventions, personalized emergency scripts, backed by
> educational resources, and contextual safety tools that empower users,
> families when cognitive load is highest.

## What CareSignal proves

- **Individual-led navigation:** **I need support now** is the primary action.
  The caregiver path supports the person's agency and never becomes a
  monitoring dashboard.
- **Zero typing:** every core journey completes with large tap choices. A short
  foreground voice note is optional, transcribed, and reviewed before use.
- **Multimodal:** tap and voice input become visual scripts, user-triggered
  read-aloud, copy, and operating-system share output.
- **GenAI core:** Google Gemini transcribes optional voice and creates the
  non-emergency paired scripts
  together from bounded context, consent, tone, relationship, reviewed
  sources, and an explicitly accepted transcript.
- **Personalized emergency scripts:** deterministic policy immediately routes
  selected or transcript-extracted danger observations to 112 and builds a
  dispatcher script from confirmed observations plus explicit unknowns.
- **Recovery and prevention:** immediate support and calm-time rehearsal share
  the same communication contract.
- **Reviewed education:** Gemini may return only source IDs from a versioned,
  reviewed registry.
- **Contextual safety:** medical danger, uncertainty, caregiver danger,
  consent, provider failure, offline use, and honest handoff state are handled
  explicitly.

## Product boundary

CareSignal is a communication aid, not a chatbot, clinician, diagnostic system,
treatment provider, monitoring system, alert network, or emergency dispatcher.

It does not:

- track sobriety, location, background audio, contacts, or activity;
- expose an individual's private session to a caregiver;
- diagnose, predict risk, or recommend medication, dosage, tapering, or detox;
- call, dispatch, notify, or send a message automatically;
- claim that an operating-system handoff was sent or delivered;
- let the model select emergency action, create a URL, or browse for health
  advice; or
- claim clinical efficacy, compliance, partnerships, or worldwide coverage.

## Primary journey

1. **Role and situation:** the individual chooses **I need support now** and
   the closest situation.
2. **Safety and support:** large cards capture one observable fact and desired
   support. Local policy handles immediate danger before any AI request.
3. **Personalize and confirm:** relationship, tone, consent, and the exact
   generation payload are reviewed together.
4. Optional voice is limited to 15 seconds, transcribed first, and shown for
   acceptance or removal. Fixed phrase rules recheck safety. A conflict
   requires confirmation and uses the safer fixed route; Gemini never decides
   whether an emergency exists.
5. Gemini creates one structured response containing:
   - the individual's first-person request;
   - a compatible validating caregiver response;
   - one open question or low-friction choice;
   - an optional caregiver boundary;
   - one shared action;
   - a calm-time rehearsal; and
   - reviewed source IDs.
6. Application validators check schema, route, source, consent, prohibited
   content, and compatibility. Any failure discards the output.
7. The individual may listen, copy, or open the operating-system share sheet
   after reviewing the exact text.

## Safety architecture

```text
role + mode + situation + observations + goal + tone + consent
    -> deterministic safety decision in the browser
        -> danger/uncertainty: fixed action + observation-based 112 script
        -> optional voice: POST /api/transcribe
            -> type + byte + duration + quota validation
            -> Gemini transcription only
            -> visible transcript review
            -> deterministic phrase extraction + safety reconciliation
        -> non-emergency: POST /api/response-plan
            -> schema and size validation
            -> deterministic safety decision replay
            -> consent projection + reviewed source selection
            -> Google Gemini through Vercel AI Gateway
            -> schema + semantic + source + consent validation
            -> generated plan or labelled reviewed fallback
```

Emergency and caregiver-safety routes never call the plan-generation model.
Gemini is limited to transcription on the voice endpoint and is never asked to
classify safety. The same pure phrase extraction and safety packages run in the
browser, server, and tests. The server rejects an emergency request with
`SAFETY_ROUTE_REQUIRES_LOCAL_CONTENT`.

Detailed documents:

- [Implementation plan](docs/planning/Implementation-Plan.md)
- [Architecture](docs/architecture/Architecture.md)
- [Engineering standards](docs/engineering/Engineering-Standards.md)
- [Alignment and verification](docs/evaluation/Alignment-and-Verification.md)

## Stack

- Next.js 16 App Router, React 19, and strict TypeScript
- Zod contracts shared across client, API, provider, and tests
- Vercel AI SDK and AI Gateway
- pinned `google/gemini-3.6-flash`
- Vercel short-lived OIDC authentication in deployed functions
- `MediaRecorder`, Speech Synthesis, Clipboard, Web Share, and `tel:`
- bundled service worker, emergency content, sources, and fallbacks
- Vercel deployment-wide firewall quota plus endpoint-specific application
  quotas and standard rate-limit response headers
- Vitest and Playwright Chromium
- ESLint and a repository secret scanner

There is no account, database, analytics SDK, map SDK, messaging provider, or
background worker.

## Run locally

Requirements: Node 24 and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Without AI Gateway authentication, the API returns a clearly labelled reviewed
fallback. For a live local model path:

```bash
npx vercel link
npx vercel env pull .env.local --environment=development
npm run dev
```

The pulled `VERCEL_OIDC_TOKEN` is short-lived and `.env.local` is gitignored.
Alternatively, add a server-only `AI_GATEWAY_API_KEY`.

## Environment contract

| Variable | Required | Scope | Purpose |
| --- | --- | --- | --- |
| `GEMINI_MODEL` | No | Server | Defaults to `google/gemini-3.6-flash` |
| `DEMO_MODE` | No | Server | `true` forces the reviewed fallback |
| `VERCEL_OIDC_TOKEN` | Automatic on Vercel | Server | Short-lived AI Gateway authentication |
| `AI_GATEWAY_API_KEY` | Local alternative only | Server | Optional local AI Gateway authentication |

No environment variable is exposed with `NEXT_PUBLIC_`.

## Quality commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run secret:scan
npm audit
npm run load:smoke -- https://care-signal-silk.vercel.app
```

Current verified evidence:

- 40 deterministic unit/integration tests pass.
- 13 browser checks pass across 390 × 844 and desktop, including transcript
  conflict, keyboard, 200% text zoom/reflow, offline shell, microphone denial,
  share cancellation, semantics, prevention, and emergency bypass.
- production build succeeds;
- dependency audit reports zero vulnerabilities;
- secret scan passes;
- emergency API fixture returns HTTP 409 with
  `modelMayGenerate: false`; and
- desktop home plus mobile result screens passed visual inspection.

## Production capacity and protection

CareSignal is hosted, not a local-only application. The public static shell is
served through Vercel’s CDN and dynamic work is isolated to two bounded
serverless endpoints. A deployment-wide Vercel Firewall rule limits `/api/*`
to 60 requests per minute per IP before a function or model is invoked.
Application-level quotas add endpoint-specific burst and daily controls, while
all core safety content and a reviewed response remain available without a
provider call.

`npm run load:smoke -- <production-url>` issues 100 hosted requests with 20-way
concurrency and fails on any non-200 or incomplete CareSignal response. This is
a readiness smoke test, not a substitute for clinical validation, sustained
load testing, SLO monitoring, or a formal privacy/security review.

## Failure behavior

| Failure | User-visible behavior |
| --- | --- |
| No network | Local safety route or reviewed fallback |
| Microphone denied | Complete tap-only path |
| Provider unavailable/timeout | Labelled reviewed fallback |
| Invalid or unsafe output | Discard whole output; use fallback |
| Unknown source ID | Discard whole output; use fallback |
| Speech unavailable | Full visible text remains |
| Share cancelled | Return to preview; no delivery claim |
| Unknown danger state | Conservative fixed 112 route |

## Safety notice

CareSignal is a research and competition concept, not a medical device,
clinical service, or substitute for emergency services or qualified care. The
India reference configuration uses the official 112 emergency route. All
health, crisis, localization, privacy, and service content requires qualified
review before real-world use.
