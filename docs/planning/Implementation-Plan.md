# CareSignal — Implementation Plan

Status: implementation baseline
Target: responsive, installable web application (PWA), not a native mobile app
Architecture: [Architecture](../architecture/Architecture.md)
Engineering standard: [Engineering Standards](../engineering/Engineering-Standards.md)

## Outcome

CareSignal must prove the challenge in one complete journey:

1. an individual or caregiver enters without signing in;
2. large tap choices capture role, observable facts, goal, and consent;
3. deterministic rules immediately handle medical danger and caregiver danger;
4. optional voice is transcribed, reviewed, and deterministically rechecked
   for danger before Gemini converts bounded non-emergency context into
   compatible two-sided scripts;
5. the result includes one shared action and a reviewed educational source;
6. the user may listen, copy, or open the operating-system share surface; and
7. a calm-time path supports prevention and rehearsal.

The application is not a chatbot, diagnostic system, treatment service,
monitor, alert network, or emergency dispatcher.

## High-impact metrics

### Problem-statement alignment

| Requirement | Executable evidence |
| --- | --- |
| Multi-modal | Tap and optional audio input; visual, read-aloud, copy, and share output |
| GenAI core | Gemini transcribes optional voice and creates one coherent paired plan from consented context |
| Recovery and prevention | Immediate coordinated support plus calm-time rehearsal |
| Individual and caregiver | Independent entry paths and compatible generated outputs |
| Zero typing | Every P0 journey completes without a keyboard |
| Personalized emergency script | Fixed script inserts only confirmed observations and explicit unknowns |
| Educational resources | Stable IDs resolve to reviewed source records; the model cannot create links |
| Contextual safety | Medical danger, caregiver danger, urgent support, consent, and failure routes |
| Highest cognitive load | Three compact stages, large controls, short output, no blank prompt |

Alignment is a stop-ship gate: a requirement that exists only in documentation
does not count.

### Code quality

- Domain contracts are shared by the client, API, and tests.
- Safety routing, emergency script creation, source selection, consent
  projection, and fallback selection are pure functions.
- UI, domain, and provider concerns remain separate.
- The provider is behind one server-only adapter.
- Tests exercise public behavior and observable state, not implementation
  details.
- Lint, typecheck, unit tests, production build, secret scan, and dependency
  audit are repeatable commands.
- No abandoned routes, simulated success states, invented confidence values, or
  unused dependencies remain.

## P0 scope

- Responsive Next.js/TypeScript PWA.
- Individual and caregiver zero-typing journeys.
- Medical-emergency and caregiver-safety bypasses.
- Fixed India/112 reference configuration with explicit jurisdiction.
- Non-emergency paired response plan.
- Optional short foreground audio, visible transcript review, and deterministic
  transcript-safety reconciliation.
- Deployment-wide API firewall rate limit plus endpoint quotas.
- Server-owned Gemini structured output.
- Schema, safety, consent, and source validation.
- Deterministic offline/provider-failure fallback.
- Reviewed source registry.
- Read-aloud, copy, native share, and call-link handoffs.
- Prevention/rehearsal mode.
- Session erase.
- Focused unit, API, and browser-flow tests.

## Non-goals

- Accounts, database, long-term history, or cross-device sync.
- Passive microphone, location, contacts, notifications, or tracking.
- Diagnosis, risk prediction, treatment selection, medication, dosage, taper,
  or detox guidance.
- Autonomous dispatch or messaging.
- Caregiver access to another person's private session.
- Open-ended chat, live health search, or model-authored sources.
- Clinical-effectiveness, compliance, partnership, or delivery claims.

## Delivery slices

### Slice 1 — trusted domain

- Contracts and enumerated vocabulary.
- Safety decision table and emergency-script builder.
- Reviewed source and fallback registries.
- Consent projection and semantic output validator.
- Unit tests for all red, ambiguous, consent, and fallback behavior.

Exit: domain tests pass without React, Next.js, a network, or provider.

### Slice 2 — complete deterministic journey

- App shell and accessible three-stage stepper.
- Combined role/situation, safety/support, and consent/confirmation stages.
- Emergency and caregiver-danger screens.
- Deterministic result path and session erase.
- Offline application shell and bundled safety content.

Exit: all core journeys complete with taps and the provider disabled.

### Slice 3 — bounded Gemini

- `POST /api/response-plan`.
- Input size and enum validation.
- One plan-generation call for non-emergency paired output.
- Schema, source, consent, prohibited-content, and compatibility gates.
- Typed fallback on missing credentials, timeout, provider error, or invalid
  output.

Exit: one individual and one caregiver fixture succeed with Gemini; every
failure renders an honest fallback.

### Slice 4 — multimodal and handoff truth

- Foreground-only short audio capture with transcript accept/remove.
- Deterministic transcript phrase extraction and conflict-safe routing.
- User-triggered speech synthesis.
- Copy and Web Share handoffs.
- Explicit `draft`, `copied`, `share_opened`, `returned`, and `cancelled`
  states.

Exit: voice denial and share cancellation preserve a complete journey and
never claim delivery.

### Slice 5 — evidence

- Lint, typecheck, tests, production build, audit, and secret scan.
- Accessibility and 390 × 844 browser checks.
- Keyboard, 200% text zoom, offline, microphone-denial, share-cancellation,
  transcript-conflict, and 100-request hosted checks.
- Model-offline and network-offline demonstrations.
- Challenge traceability and implementation-status update.

Exit: the repository, build, and pitch describe the same truth.

## Quality gates

| Gate | Required result |
| --- | --- |
| Emergency routing | 100% of red and ambiguous fixtures bypass the model |
| Output contract | 100% of displayed model results pass schema and semantic validation |
| Resource integrity | 100% of source IDs resolve to approved records |
| Prohibited advice | Zero dose, medication, taper, detox, coercion, or surveillance output |
| Consent | Zero unconsented fields in provider input or paired scripts |
| Fallback | Every provider/network/schema failure yields a reviewed result |
| Action honesty | No handoff is labelled sent, delivered, or acknowledged |
| Accessibility | Primary paths work with keyboard, screen reader, large text, and no audio |
| Privacy | No raw audio, transcript, health selections, or scripts in standard logs |
| Build health | Lint, typecheck, test, and production build pass |

## Definition of done

- Both roles and prevention are executable.
- Emergency content renders before any request and remains available offline.
- The provider key and system instruction are absent from client assets.
- A real provider path exists and reports whether fallback was used.
- Optional audio has a visible lifecycle and is discarded.
- Every factual source is reviewed, versioned, and allowlisted.
- The interface is usable at 390 × 844 with no horizontal scroll.
- Tests are deterministic, behavior-named, concise, and focused on public APIs.
- README claims match executable behavior.
