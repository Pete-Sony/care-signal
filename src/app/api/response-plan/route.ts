import { NextResponse } from "next/server";

import { ResponsePlanRequestSchema } from "@/domain/contracts";
import { generateResponsePlan } from "@/server/generate-response-plan";
import { createGeminiProvider } from "@/server/gemini";

export const runtime = "nodejs";
export const maxDuration = 10;

const MAX_REQUEST_BYTES = 1_500_000;
const ALLOWED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
]);

function invalidRequest(message: string, status = 400) {
  return NextResponse.json(
    { ok: false, errorCode: "INVALID_REQUEST", message },
    { status },
  );
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_REQUEST_BYTES) {
    return invalidRequest("The request is too large.", 413);
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return invalidRequest("Expected multipart form data.", 415);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return invalidRequest("The request body could not be read.");
  }

  const input = form.get("input");
  if (typeof input !== "string" || input.length > 8_000) {
    return invalidRequest("The structured input is missing or too large.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(input);
  } catch {
    return invalidRequest("The structured input is not valid JSON.");
  }

  const parsed = ResponsePlanRequestSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return invalidRequest("The structured input does not match the contract.");
  }

  const audioPart = form.get("audio");
  let audio: { mimeType: string; bytes: Uint8Array } | undefined;
  if (audioPart instanceof File && audioPart.size > 0) {
    if (
      audioPart.size > 1_000_000 ||
      !ALLOWED_AUDIO_TYPES.has(audioPart.type)
    ) {
      return invalidRequest("The audio type or size is not supported.", 413);
    }
    audio = {
      mimeType: audioPart.type,
      bytes: new Uint8Array(await audioPart.arrayBuffer()),
    };
  }

  const model = process.env.GEMINI_MODEL ?? "google/gemini-3.6-flash";
  const provider = createGeminiProvider(model);

  const result = await generateResponsePlan(parsed.data, {
    provider,
    audio,
    forceFallback: process.env.DEMO_MODE === "true",
  });

  return NextResponse.json(result, {
    status: result.ok ? 200 : 409,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
