"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_RECORDING_MS = 15_000;

export interface VoiceRecording {
  audio: Blob;
  durationMs: number;
}

interface VoiceCaptureProps {
  recording: VoiceRecording | null;
  onChange: (recording: VoiceRecording | null) => void;
}

export function VoiceCapture({ recording, onChange }: VoiceCaptureProps) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const [status, setStatus] = useState<
    "idle" | "requesting" | "recording" | "denied" | "unsupported"
  >("idle");
  const [seconds, setSeconds] = useState(0);

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const stopRecording = useCallback(() => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
    setStatus("idle");
  }, []);

  useEffect(() => {
    if (status !== "recording") return;
    const interval = setInterval(() => {
      setSeconds((value) => value + 1);
    }, 1_000);
    return () => clearInterval(interval);
  }, [status]);

  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.visibilityState === "hidden") stopRecording();
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", stopWhenHidden);
      stopRecording();
      releaseStream();
    };
  }, [releaseStream, stopRecording]);

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setStatus("unsupported");
      return;
    }

    setStatus("requesting");
    setSeconds(0);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size > 0) {
          onChange({
            audio: blob,
            durationMs: Math.min(
              MAX_RECORDING_MS,
              Math.max(1, Date.now() - startedAtRef.current),
            ),
          });
        }
        releaseStream();
      };
      startedAtRef.current = Date.now();
      recorder.start();
      setStatus("recording");
      timerRef.current = setTimeout(stopRecording, MAX_RECORDING_MS);
    } catch {
      releaseStream();
      setStatus("denied");
    }
  }

  return (
    <section className="voice-card" aria-labelledby="voice-title">
      <div>
        <p className="eyebrow">Optional voice context</p>
        <h3 id="voice-title">Add up to 15 seconds</h3>
        <p>
          Recording is foreground-only and used for this request. The full path
          works without it.
        </p>
      </div>

      {recording ? (
        <div className="voice-actions">
          <span className="status-chip success">Voice note ready</span>
          <button
            className="button secondary"
            onClick={() => onChange(null)}
            type="button"
          >
            Remove recording
          </button>
        </div>
      ) : (
        <button
          className="button secondary"
          disabled={status === "requesting"}
          onClick={status === "recording" ? stopRecording : startRecording}
          type="button"
        >
          {status === "recording"
            ? `Stop recording · ${seconds}s`
            : status === "requesting"
              ? "Requesting microphone…"
              : "Record voice context"}
        </button>
      )}

      {(status === "denied" || status === "unsupported") && (
        <p className="inline-notice" role="status">
          {status === "denied"
            ? "Microphone access was not granted. Continue with taps."
            : "Voice recording is unavailable here. Continue with taps."}
        </p>
      )}
    </section>
  );
}
