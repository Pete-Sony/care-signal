# CareSignal — Alignment and Verification

Verified: 2026-07-25

## High-impact problem-statement alignment

| Problem requirement | Implementation evidence | Automated evidence | Status |
| --- | --- | --- | --- |
| Multi-modal | Tap cards, optional reviewed voice transcript, visual scripts, speech synthesis, copy, and Web Share | Transcript-conflict and voice-denial browser tests | Implemented |
| GenAI-powered | Gemini transcribes optional voice and composes bounded paired scripts through Vercel AI Gateway | Fake-provider validation tests; live Gateway reaches account billing gate | Implemented; account activation required for live output |
| Recovery and prevention | Immediate support path and individual-led rehearsal path | Browser rehearsal journey | Implemented |
| Individuals | Dominant **I need support now** entry and first-person result card | Mobile and desktop primary browser journey | Implemented |
| Caregivers | Secondary observed-facts path, response, question, boundary, and safety route | Caregiver emergency browser journey | Implemented |
| Zero typing | Core journeys use button selections only | Playwright completes without keyboard input | Implemented |
| Personalized emergency scripts | Selected observations populate a fixed dispatcher script with unknown cause stated | Dispatcher unit tests and 112 browser journey | Implemented |
| Educational resources | Reviewed registry with stable IDs, publisher, jurisdiction, URL, and review date | Registry and source-allowlist tests | Implemented |
| Contextual safety tools | Medical danger, uncertainty, caregiver danger, urgent support, consent, fallback, and offline content | 11 fixed-route safety cases plus API bypass | Implemented |
| Highest cognitive load | Three stages, large controls, short scripts, read-aloud, no login or blank prompt | Mobile/desktop browser and visual verification | Implemented |

## Code-quality evidence

- Pure domain functions own safety, dispatcher scripts, fallbacks, consent
  projection, and semantic validation.
- Shared Zod contracts serve UI, API, provider, and tests.
- Provider access is behind one server adapter.
- UI never receives provider credentials or unrestricted prompts.
- Tests use public functions and observable behavior.
- Production and browser checks are repeatable through package scripts.
- Dependencies are pinned by `package-lock.json`.
- Security overrides resolve current transitive advisories without forcing
  incompatible framework versions.

## Verification result

```text
lint                 pass
strict typecheck     pass
unit/integration     40 pass
browser checks       13 pass; 1 intentional project skip
production build     pass
secret scan          pass
npm audit            0 vulnerabilities
runtime home         HTTP 200
emergency API        HTTP 409; modelMayGenerate=false
visual QA            desktop home + 390x844 result pass
hosted capacity      100-request smoke required at release
deployment firewall /api/* 60 requests/minute/IP
```

## Remaining external account gate

The Vercel project, OIDC token flow, Gemini model variable, and live-provider
adapter are configured. Vercel AI Gateway currently responds with HTTP 403
because the owning Vercel team has no payment card on file. The app handles
this honestly with the reviewed fallback.

No code or secret change is needed after account activation. Add a valid card
in Vercel AI Gateway, then redeploy and run the production response-plan smoke
test. This gate prevents claiming a successful live model response today; it
does not affect deterministic safety, fallback, or the deployed interface.
