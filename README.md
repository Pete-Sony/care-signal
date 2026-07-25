# CareSignal

**Status:** PromptWars implementation-ready decision brief; no application has
been built in this repository.

**Approach:** individual-caregiver coordination through observable facts,
consent, and two-sided communication.

## Challenge

> Design and build a multi-modal, GenAI-powered recovery and prevention
> platform that supports individuals navigating substance use disorders and
> their caregivers. The solution must utilize generative AI as a core engine to
> provide zero-typing interventions, personalized emergency scripts, backed by
> educational resources, and contextual safety tools that empower users,
> families when cognitive load is highest.

## Product thesis

CareSignal treats recovery support as a communication problem involving two
people with different needs. An individual can ask for help without composing a
message. A caregiver can select observable facts without diagnosing. Gemini
produces coordinated, nonjudgmental language for both sides while deterministic
application policy owns emergency action, caregiver safety, consent, and
resources.

CareSignal is not a monitoring dashboard, alert network, or tool for controlling
another person.

## Users, pain, and outcome

### Individual

An adult navigating substance use who needs to communicate what kind of support
would help, preserve privacy, and avoid explaining everything under stress.

### Caregiver

A trusted adult who may be frightened, uncertain what they are observing,
unsure what to say, or in need of a safe boundary.

### Costly pain

Caregivers can panic, confront, over-question, or miss an observable emergency.
Individuals can feel judged or surveilled and may not be able to formulate a
request. Existing resources often separate the two people instead of helping
them coordinate one immediate action.

### Required outcome

Within one short interaction:

1. each person can enter through their own zero-typing path;
2. observable danger and caregiver danger route correctly;
3. both sides receive usable, compatible language;
4. sharing remains explicit and consent-scoped;
5. one verified resource explains the action; and
6. both can rehearse a future situation.

## Why GenAI is core

For non-emergency situations, Gemini is a perspective-aware communication
composer. It converts role, observed facts, desired outcome, relationship,
tone, consent preferences, and optional voice context into:

- an individual’s specific support request;
- a caregiver’s validating sentence;
- one open question or low-friction choice;
- an optional caregiver boundary;
- a shared next action;
- a short source-grounded explanation; and
- a calm-time rehearsal for the next similar situation.

The paired scripts must agree without exposing information one side did not
choose to share. Static phrase lists cannot adapt both perspectives, tone, and
relationship while keeping the exchange short and coherent. Gemini does not
assign risk or determine whether a person is safe.

## Complete journey

### Individual journey

1. The person chooses **Help me ask someone**.
2. Large cards capture the current need: stay with me, help me leave, listen,
   contact human support, or give me space while remaining reachable.
3. The person selects what may be shared and with whom.
4. Optional voice adds a short context statement.
5. Observable danger questions run before generation.
6. Gemini produces a concise support request, no more than three immediate
   actions, read-aloud output, and one verified source card.
7. The user reviews the exact content before copy or native share handoff.

### Caregiver journey

1. The caregiver chooses observable facts such as responsive and asking for
   help, agitated but responsive, wants space, not responding, abnormal
   breathing, collapse, immediate danger, or **I do not feel safe**.
2. Deterministic policy handles medical danger and caregiver danger first.
3. For non-emergency support, the caregiver selects a goal: listen, offer help,
   set a boundary, find human support, or give space.
4. Gemini creates a validating sentence, one question or choice, an optional
   boundary, and a shared next action compatible with the individual path.
5. The caregiver hears or practices the language and opens one relevant
   educational source.

### Emergency journey

1. Observable immediate-danger facts render **Call 112 now** synchronously.
2. A fixed dispatcher script includes only confirmed observations and explicit
   unknowns.
3. Gemini may simplify or translate the script without adding facts, medical
   instructions, or delays.
4. **I do not feel safe** gives the caregiver a fixed leave/seek-safe-place
   route and emergency action when danger is immediate.

### Prevention journey

In a calm moment, the individual and caregiver can independently rehearse:

- what support is welcome;
- what information may be shared;
- one authentic request and response;
- one caregiver boundary;
- one sign that changes the route to human help; and
- one source-backed learning card.

No shared account, passive feed, or background notification is required.

## Problem-statement traceability

| Requirement | Judge-visible proof |
| --- | --- |
| Multi-modal | Tap/voice input; paired visual scripts, read-aloud, practice, copy, call, and share-preview output |
| GenAI-powered | Gemini creates coherent, perspective-aware scripts for two roles from bounded context |
| Recovery and prevention | Immediate coordinated response plus calm-time communication rehearsal |
| Individuals and caregivers | Both have complete independent entry paths and compatible outputs |
| Zero typing | All core paths complete with large observed-fact and goal choices |
| Personalized emergency scripts | Confirmed observations populate the fixed script; Gemini may adapt language but not actions or facts |
| Educational resources | Individual and caregiver cards resolve through route-compatible allowlisted sources |
| Contextual safety tools | Medical danger, emotional urgency, caregiver danger, consent, and worsening routes |
| Highest cognitive load | One choice at a time, literal labels, short paired scripts, read-aloud, and no blank prompt |

## Minimum interfaces and data flow

Proposed stack: Next.js and TypeScript, server-owned Gemini Flash, a static
reviewed resource registry, browser speech input/output, and native share/copy
handoffs. No account, database, real-time feed, or messaging provider is
required for the competition MVP.

```text
role + observed facts + goal + consent + optional transcript
    -> deterministic safety and caregiver-safety decision
        -> emergency: fixed action + dispatcher script
        -> non-emergency: POST /api/response-plan
            -> approved source retrieval
            -> Gemini paired-script composition
            -> schema, privacy, source, and safety validation
            -> response plan or deterministic fallback
```

Minimum request:

- role, observable facts, desired outcome, relationship category, tone,
  consented fields, language, and optional bounded transcript.

Minimum response:

- safety tier, individual request, caregiver response, optional boundary,
  shared action, source IDs, explicit unknowns, provider status, and fallback
  status.

## Safety and resilience

- Deterministic application rules own emergency and caregiver-safety routes.
- Caregiver inputs describe observations, never diagnoses.
- The individual controls which fields, recipient, and message are shared.
- The model cannot recommend restraint, coercion, deception, secret tracking,
  medication, dosage, tapering, detox, or treatment decisions.
- The interface distinguishes draft, reviewed, external handoff opened,
  cancelled, sent, and acknowledged; the MVP stops at user-controlled handoff.
- Provider failure returns a labelled, reviewed pair of scripts while fixed
  safety and resource actions remain available.

## Three-hour build blocks

| Time | Deliverable |
| --- | --- |
| 0:00–0:30 | Role contracts, safety rules, consent fields, source records, and deployed shell |
| 0:30–1:05 | Individual and caregiver zero-typing entry plus fixed emergency routes |
| 1:05–1:40 | Server-owned paired-script generation, validation, and fallback |
| 1:40–2:05 | Paired result cards, boundary, read-aloud, source, and share preview |
| 2:05–2:30 | Prevention rehearsal and focused safety/privacy/provider tests |
| 2:30–3:00 | Mobile/accessibility verification, deployment, evidence, and pitch |

## Concept score

| User value | Visible AI | 3-hour feasibility | Demo reliability | Originality | Alignment | Total |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4 | 4 | 5 | 5 | 4 | 4 | **26/30** |

## Top risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Caregiver support becomes surveillance | No passive feed; explicit field/recipient/message consent |
| Caregiver language becomes coercive | Agency and boundary rules plus semantic validation |
| Product under-serves the individual | Full self-entry and support-request journey independent of caregiver mode |
| Paired scripts contradict each other | Generate and validate them as one structured response |
| External handoff is mistaken for delivery | Honest action-state model and no server messaging in the MVP |

## Non-goals

- passive monitoring, background microphone/location, or sobriety tracking;
- caregiver access to history, private sessions, or unshared context;
- diagnosis, treatment decisions, medication, dosage, taper, or detox advice;
- automatic emergency dispatch, caregiver alerts, or message-delivery claims;
- clinical-effectiveness, compliance, partnership, or worldwide-coverage
  claims.

## Safety notice

CareSignal is a research and competition concept, not a medical device,
clinical service, or substitute for emergency services or qualified care. The
India reference configuration uses the official 112 emergency route; all
health and service content requires qualified review before real-world use.
