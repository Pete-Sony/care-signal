import { NextResponse } from "next/server";

import { ResponsePlanRequestSchema } from "@/domain/contracts";
import { generateResponsePlan } from "@/server/generate-response-plan";
import { createGeminiProvider } from "@/server/gemini";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/server/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 10;

const MAX_REQUEST_BYTES = 20_000;
const RESPONSE_PLAN_QUOTA = {
  burstLimit: 20,
  burstWindowMs: 10 * 60 * 1_000,
  dailyLimit: 100,
};

function invalidRequest(
  message: string,
  status = 400,
  headers: HeadersInit = {},
) {
  return NextResponse.json(
    { ok: false, errorCode: "INVALID_REQUEST", message },
    { status, headers },
  );
}

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(
    getClientIdentifier(request),
    "response-plan",
    RESPONSE_PLAN_QUOTA,
  );
  const quotaHeaders = rateLimitHeaders(rateLimit);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "RATE_LIMITED",
        message: "Too many requests. Please use the reviewed local plan and try later.",
      },
      { status: 429, headers: quotaHeaders },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_REQUEST_BYTES) {
    return invalidRequest("The request is too large.", 413, quotaHeaders);
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return invalidRequest("Expected multipart form data.", 415, quotaHeaders);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return invalidRequest("The request body could not be read.", 400, quotaHeaders);
  }

  const input = form.get("input");
  if (typeof input !== "string" || input.length > 8_000) {
    return invalidRequest(
      "The structured input is missing or too large.",
      400,
      quotaHeaders,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(input);
  } catch {
    return invalidRequest(
      "The structured input is not valid JSON.",
      400,
      quotaHeaders,
    );
  }

  const parsed = ResponsePlanRequestSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return invalidRequest(
      "The structured input does not match the contract.",
      400,
      quotaHeaders,
    );
  }

  const audioPart = form.get("audio");
  if (audioPart instanceof File && audioPart.size > 0) {
    return invalidRequest(
      "Audio must be transcribed and reviewed before generation.",
      400,
      quotaHeaders,
    );
  }

  const model = process.env.GEMINI_MODEL ?? "google/gemini-3.6-flash";
  const provider = createGeminiProvider(model);

  const result = await generateResponsePlan(parsed.data, {
    provider,
    forceFallback: process.env.DEMO_MODE === "true",
  });

  return NextResponse.json(result, {
    status: result.ok ? 200 : 409,
    headers: {
      "Cache-Control": "no-store",
      ...quotaHeaders,
    },
  });
}
