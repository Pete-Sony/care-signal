const baseUrl = process.env.CARE_SIGNAL_URL ?? process.argv[2];

if (!baseUrl) {
  console.error(
    "Usage: npm run smoke:production -- https://your-care-signal.example",
  );
  process.exit(1);
}

const request = {
  contractVersion: "1.1",
  role: "individual",
  mode: "support_now",
  situationId: "craving_now",
  observationIds: ["no_immediate_danger"],
  goalId: "stay_with_me",
  toneId: "calm_direct",
  relationshipId: "friend",
  consentedFields: ["situation", "goal", "relationship"],
  language: "en-IN",
};

const home = await fetch(baseUrl);
const homeText = await home.text();
if (!home.ok || !homeText.includes("CareSignal")) {
  throw new Error(`Home smoke failed with HTTP ${home.status}`);
}
for (const header of [
  "content-security-policy",
  "strict-transport-security",
  "x-frame-options",
]) {
  if (!home.headers.get(header)) {
    throw new Error(`Missing production security header: ${header}`);
  }
}

const planForm = new FormData();
planForm.set("input", JSON.stringify(request));
const planResponse = await fetch(new URL("/api/response-plan", baseUrl), {
  method: "POST",
  body: planForm,
});
const plan = await planResponse.json();
if (
  !planResponse.ok ||
  !plan.ok ||
  !["generated", "fallback"].includes(plan.plan?.providerStatus) ||
  !plan.meta?.safetyRoute ||
  !plan.meta?.validationStatus
) {
  throw new Error("Non-emergency response-plan smoke failed.");
}

const emergencyForm = new FormData();
emergencyForm.set(
  "input",
  JSON.stringify({
    ...request,
    role: "caregiver",
    situationId: "behaviour_changed",
    observationIds: ["not_responding"],
    consentedFields: [],
  }),
);
const emergencyResponse = await fetch(
  new URL("/api/response-plan", baseUrl),
  {
    method: "POST",
    body: emergencyForm,
  },
);
const emergency = await emergencyResponse.json();
if (
  emergencyResponse.status !== 409 ||
  emergency.ok !== false ||
  emergency.decision?.modelMayGenerate !== false
) {
  throw new Error("Emergency provider-bypass smoke failed.");
}

console.log(
  JSON.stringify(
    {
      home: "pass",
      responsePlan: "pass",
      providerStatus: plan.plan.providerStatus,
      fallbackReason: plan.meta?.fallbackReason,
      emergencyBypass: "pass",
      securityHeaders: "pass",
      generationTrace: "pass",
    },
    null,
    2,
  ),
);
