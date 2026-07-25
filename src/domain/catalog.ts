import type {
  ConsentField,
  GoalId,
  Mode,
  ObservationId,
  RelationshipId,
  Role,
  SafetyRoute,
  SituationId,
  SourceRecord,
  ToneId,
} from "./contracts";

export interface Choice<T extends string> {
  id: T;
  label: string;
  description: string;
}

const choices = <T extends string>(items: Array<Choice<T>>) => items;

export const roleChoices = choices<Role>([
  {
    id: "individual",
    label: "I need support",
    description: "Create a clear request for someone you trust.",
  },
  {
    id: "caregiver",
    label: "I’m supporting someone",
    description: "Respond to what you can observe without diagnosing.",
  },
]);

export const modeChoices = choices<Mode>([
  {
    id: "support_now",
    label: "Support right now",
    description: "Move through the current moment one choice at a time.",
  },
  {
    id: "rehearse",
    label: "Practise for later",
    description: "Prepare words and boundaries while things are calm.",
  },
]);

const individualSituations = choices<SituationId>([
  {
    id: "craving_now",
    label: "A strong urge",
    description: "I want help getting through the next few minutes.",
  },
  {
    id: "worried_after_use",
    label: "Worried after use",
    description: "I used something and want human support.",
  },
  {
    id: "need_to_talk",
    label: "I need to talk",
    description: "I need someone to listen without judging.",
  },
  {
    id: "stay_on_track",
    label: "Stay on track",
    description: "I want support with the plan I chose.",
  },
]);

const caregiverSituations = choices<SituationId>([
  {
    id: "asking_for_help",
    label: "Asking for help",
    description: "They are responsive and have asked for support.",
  },
  {
    id: "agitated_responsive",
    label: "Agitated but responsive",
    description: "I want calm words that do not escalate things.",
  },
  {
    id: "wants_space",
    label: "Wants space",
    description: "I want to respect space and remain reachable.",
  },
  {
    id: "behaviour_changed",
    label: "Something has changed",
    description: "I see a change but do not want to assume why.",
  },
]);

const rehearsalSituations = choices<SituationId>([
  {
    id: "social_pressure",
    label: "Social pressure",
    description: "Practise an exit and a request for backup.",
  },
  {
    id: "conflict",
    label: "Conflict",
    description: "Practise a calm pause and a clear boundary.",
  },
  {
    id: "returning_home",
    label: "Returning home",
    description: "Agree on what welcome support looks like.",
  },
  {
    id: "difficult_conversation",
    label: "A difficult conversation",
    description: "Practise listening, asking, and setting limits.",
  },
]);

export function getSituationChoices(
  role: Role,
  mode: Mode,
): Array<Choice<SituationId>> {
  if (mode === "rehearse") return rehearsalSituations;
  return role === "individual" ? individualSituations : caregiverSituations;
}

export const observationChoices = choices<ObservationId>([
  {
    id: "no_immediate_danger",
    label: "No immediate danger signs",
    description: "The person is responsive and breathing normally.",
  },
  {
    id: "not_sure",
    label: "I’m not sure",
    description: "I cannot confidently rule out immediate danger.",
  },
  {
    id: "not_responding",
    label: "Not responding",
    description: "They do not wake or respond when spoken to.",
  },
  {
    id: "abnormal_breathing",
    label: "Breathing looks unusual",
    description: "Breathing is slow, difficult, irregular, or sounds abnormal.",
  },
  {
    id: "collapse",
    label: "Collapse",
    description: "They collapsed or cannot stay conscious.",
  },
  {
    id: "seizure",
    label: "Seizure",
    description: "They are having or recently had a seizure.",
  },
  {
    id: "chest_pain",
    label: "Chest pain",
    description: "They report chest pain or severe pressure.",
  },
  {
    id: "severe_withdrawal",
    label: "Severe withdrawal signs",
    description: "Severe confusion, seizure, or rapidly worsening symptoms.",
  },
  {
    id: "immediate_self_harm",
    label: "Immediate self-harm danger",
    description: "There is an immediate threat or recent serious attempt.",
  },
  {
    id: "immediate_violence",
    label: "Immediate violence",
    description: "Someone may be harmed now.",
  },
  {
    id: "caregiver_unsafe",
    label: "I do not feel safe",
    description: "I need to leave or get help for my own safety.",
  },
]);

export const goalChoicesByRole: Record<Role, Array<Choice<GoalId>>> = {
  individual: choices<GoalId>([
    {
      id: "stay_with_me",
      label: "Stay with me",
      description: "Be present without asking lots of questions.",
    },
    {
      id: "help_me_leave",
      label: "Help me leave",
      description: "Help me move away from this situation.",
    },
    {
      id: "listen",
      label: "Listen",
      description: "Hear me without judging or trying to fix everything.",
    },
    {
      id: "contact_human_support",
      label: "Find human support",
      description: "Help me contact a trusted person or service.",
    },
    {
      id: "give_space",
      label: "Give me space",
      description: "Stay reachable while respecting my space.",
    },
  ]),
  caregiver: choices<GoalId>([
    {
      id: "listen",
      label: "Listen first",
      description: "Respond without interrogation or assumptions.",
    },
    {
      id: "stay_with_me",
      label: "Offer calm presence",
      description: "Make one specific, low-pressure offer.",
    },
    {
      id: "contact_human_support",
      label: "Find human support",
      description: "Offer a reviewed route to another person or service.",
    },
    {
      id: "give_space",
      label: "Respect space",
      description: "Remain reachable without monitoring.",
    },
    {
      id: "set_boundary",
      label: "Set a boundary",
      description: "State what I can do while protecting my safety.",
    },
  ]),
};

export const toneChoices = choices<ToneId>([
  {
    id: "calm_direct",
    label: "Calm and direct",
    description: "Clear words with no extra explanation.",
  },
  {
    id: "warm",
    label: "Warm",
    description: "Gentle, validating language.",
  },
  {
    id: "brief",
    label: "Very brief",
    description: "The fewest words needed.",
  },
]);

export const relationshipChoices = choices<RelationshipId>([
  { id: "friend", label: "Friend", description: "A trusted friend." },
  { id: "family", label: "Family", description: "A family member." },
  { id: "partner", label: "Partner", description: "A spouse or partner." },
  { id: "peer", label: "Peer", description: "A peer or recovery supporter." },
  { id: "other", label: "Someone else", description: "Another trusted adult." },
]);

export const consentChoices = choices<ConsentField>([
  {
    id: "situation",
    label: "The situation I selected",
    description: "Include the general kind of moment.",
  },
  {
    id: "observations",
    label: "Observable facts",
    description: "Include only the observation selected above.",
  },
  {
    id: "goal",
    label: "The support I want",
    description: "Include the selected request or boundary.",
  },
  {
    id: "relationship",
    label: "Our relationship",
    description: "Use the relationship only to adjust wording.",
  },
  {
    id: "voice_context",
    label: "My short voice note",
    description: "Include the recording in this one request.",
  },
]);

export const sourceRegistry: Record<string, SourceRecord> = {
  "in-112-v1": {
    id: "in-112-v1",
    title: "Emergency Response Support System: 112",
    publisher: "Government of India",
    url: "https://112.gov.in/",
    summary:
      "112 is the Pan-India emergency number for police, fire, rescue, and health emergencies.",
    jurisdiction: "India",
    allowedRoutes: ["medical_emergency", "caregiver_danger"],
    reviewedAt: "2026-07-25",
    status: "reviewed",
  },
  "who-overdose-v1": {
    id: "who-overdose-v1",
    title: "Opioid overdose",
    publisher: "World Health Organization",
    url: "https://www.who.int/news-room/fact-sheets/detail/opioid-overdose",
    summary:
      "Unconsciousness and breathing difficulty are observable signs that require urgent emergency action.",
    jurisdiction: "Global",
    allowedRoutes: ["medical_emergency"],
    reviewedAt: "2026-07-25",
    status: "reviewed",
  },
  "tele-manas-v1": {
    id: "tele-manas-v1",
    title: "Tele-MANAS",
    publisher: "Ministry of Health and Family Welfare, Government of India",
    url: "https://telemanas.mohfw.gov.in/home",
    summary:
      "Tele-MANAS provides free 24/7 mental-health support in India at 14416.",
    jurisdiction: "India",
    allowedRoutes: ["urgent_support", "coordinated_support"],
    reviewedAt: "2026-07-25",
    status: "reviewed",
  },
  "samhsa-recovery-v1": {
    id: "samhsa-recovery-v1",
    title: "About Recovery",
    publisher: "SAMHSA",
    url: "https://www.samhsa.gov/substance-use/recovery/about",
    summary:
      "Recovery is personal and can be supported through many pathways, including family and peer support.",
    jurisdiction: "General education; services are US-specific",
    allowedRoutes: ["coordinated_support"],
    reviewedAt: "2026-07-25",
    status: "reviewed",
  },
};

export function getChoiceLabel<T extends string>(
  items: Array<Choice<T>>,
  id: T,
): string {
  return items.find((item) => item.id === id)?.label ?? id;
}

export function getSituationLabel(id: SituationId): string {
  return (
    [...individualSituations, ...caregiverSituations, ...rehearsalSituations].find(
      (item) => item.id === id,
    )?.label ?? id
  );
}

export function getObservationLabel(id: ObservationId): string {
  return getChoiceLabel(observationChoices, id);
}

export function getSourceRecords(
  ids: string[],
  route?: SafetyRoute,
): SourceRecord[] {
  return ids
    .map((id) => sourceRegistry[id])
    .filter(
      (source): source is SourceRecord =>
        Boolean(source) &&
        source.status === "reviewed" &&
        (!route || source.allowedRoutes.includes(route)),
    );
}
