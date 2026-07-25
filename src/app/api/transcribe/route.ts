import { NextResponse } from "next/server";

import { extractTranscriptSafetySignals } from "@/domain/safety";
import { createGeminiTranscriber } from "@/server/gemini";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/server/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 10;

const MAX_REQUEST_BYTES = 1_200_000;
const MAX_AUDIO_BYTES = 1_000_000;
const MAX_DURATION_MS = 15_000;
const ALLOWED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
]);
const TRANSCRIPTION_QUOTA = {
  burstLimit: 10,
  burstWindowMs: 10 * 60 * 1_000,
  dailyLimit: 50,
};

function errorResponse(
  errorCode: string,
  message: string,
  status: number,
  headers: HeadersInit,
) {
  return NextResponse.json(
    { ok: false, errorCode, message },
    { status, headers },
  );
}

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(
    getClientIdentifier(request),
    "transcription",
    TRANSCRIPTION_QUOTA,
  );
  const quotaHeaders = rateLimitHeaders(rateLimit);
  const responseHeaders = {
    "Cache-Control": "no-store",
    ...quotaHeaders,
  };

  if (!rateLimit.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      "Voice transcription quota reached. Continue with tap choices.",
      429,
      responseHeaders,
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_REQUEST_BYTES) {
    return errorResponse(
      "INVALID_AUDIO",
      "The recording is too large.",
      413,
      responseHeaders,
    );
  }

  if (!(request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    return errorResponse(
      "INVALID_AUDIO",
      "Expected multipart form data.",
      415,
      responseHeaders,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse(
      "INVALID_AUDIO",
      "The recording could not be read.",
      400,
      responseHeaders,
    );
  }

  const audio = form.get("audio");
  const durationMs = Number(form.get("durationMs"));
  if (
    !(audio instanceof File) ||
    audio.size < 1 ||
    audio.size > MAX_AUDIO_BYTES ||
    !ALLOWED_AUDIO_TYPES.has(audio.type) ||
    !Number.isFinite(durationMs) ||
    durationMs < 1 ||
    durationMs > MAX_DURATION_MS
  ) {
    return errorResponse(
      "INVALID_AUDIO",
      "Use a supported recording of 15 seconds or less.",
      400,
      responseHeaders,
    );
  }

  if (process.env.DEMO_MODE === "true") {
    return errorResponse(
      "TRANSCRIPTION_UNAVAILABLE",
      "Voice transcription is unavailable in demo mode. Continue with taps.",
      503,
      responseHeaders,
    );
  }

  try {
    const model = process.env.GEMINI_MODEL ?? "google/gemini-3.6-flash";
    const transcript = await createGeminiTranscriber(model).transcribe({
      mimeType: audio.type,
      bytes: new Uint8Array(await audio.arrayBuffer()),
    });
    return NextResponse.json(
      {
        ok: true,
        transcript,
        safetySignals: extractTranscriptSafetySignals(transcript),
        safetyExtractor: "deterministic-transcript-rules-1",
        model,
      },
      { headers: responseHeaders },
    );
  } catch {
    return errorResponse(
      "TRANSCRIPTION_UNAVAILABLE",
      "The voice note could not be transcribed. Remove it and continue with taps.",
      503,
      responseHeaders,
    );
  }
}
