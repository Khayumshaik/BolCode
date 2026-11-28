"use client";

import { useEffect, useRef, useState } from "react";

export type ElevenLabsVoiceStatus =
  | "idle"
  | "connecting"
  | "live"
  | "ending"
  | "error";

export type ElevenLabsTranscript = {
  role: "coach" | "user";
  text: string;
};

type ElevenLabsVoiceProps = {
  problemTitle: string;
  problemPrompt: string;
  language: string;
  code: string;
  cursorLine: number;
  onStatusChange?: (status: ElevenLabsVoiceStatus) => void;
  onTranscript?: (transcript: ElevenLabsTranscript) => void;
};

type VoiceHistoryTurn = {
  role: "user" | "assistant";
  content: string;
};

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const value: unknown = await response.json().catch(() => ({}));
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function responseError(
  data: Record<string, unknown>,
  fallback: string,
): string {
  return typeof data.error === "string" && data.error.trim()
    ? data.error
    : fallback;
}

function errorMessage(reason: unknown): string {
  if (reason instanceof Error) return reason.message;
  if (typeof reason === "string") return reason;
  return "The voice turn could not be completed. Please try again.";
}

function speakWithBrowserFallback(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(
    text.replace(/```[\s\S]*?```/g, "").replace(/[`*#_]/g, ""),
  );
  utterance.rate = 1.02;
  window.speechSynthesis.speak(utterance);
}

export default function ElevenLabsVoice({
  problemTitle,
  problemPrompt,
  language,
  code,
  cursorLine,
  onStatusChange,
  onTranscript,
}: ElevenLabsVoiceProps) {
  const [status, setStatus] = useState<ElevenLabsVoiceStatus>("idle");
  const [phase, setPhase] = useState(
    "Press Start, speak, then press Stop to send your question.",
  );
  const [error, setError] = useState("");
  const [audioUrl, setAudioUrl] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioUrlRef = useRef<string | null>(null);
  const historyRef = useRef<VoiceHistoryTurn[]>([]);

  useEffect(() => {
    onStatusChange?.(status);
  }, [onStatusChange, status]);

  useEffect(() => {
    return () => {
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        if (recorder.state !== "inactive") recorder.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function clearPreviousAudio() {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setAudioUrl("");
  }

  async function submitVoiceTurn(blob: Blob) {
    if (!blob.size) {
      setError("No audio was recorded. Please try again.");
      setPhase("The recording was empty.");
      setStatus("error");
      return;
    }

    setStatus("ending");
    setError("");
    setPhase("Transcribing your question…");

    try {
      const formData = new FormData();
      const extension = blob.type.includes("mp4")
        ? "mp4"
        : blob.type.includes("ogg")
          ? "ogg"
          : "webm";

      formData.append("audio", blob, `ducktrace-recording.${extension}`);

      const transcriptionResponse = await fetch("/api/voice/transcribe", {
        method: "POST",
        body: formData,
      });

      const transcriptionData = await readJson(transcriptionResponse);
      if (!transcriptionResponse.ok) {
        throw new Error(
          responseError(
            transcriptionData,
            "Cloudflare could not transcribe the recording.",
          ),
        );
      }

      const question =
        typeof transcriptionData.text === "string"
          ? transcriptionData.text.trim()
          : "";

      if (!question) {
        throw new Error("No speech was detected. Please try again.");
      }

      onTranscript?.({ role: "user", text: question });

      const previousHistory = historyRef.current.slice(-10);
      setPhase("Asking the DuckTrace coach…");

      const coachResponse = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          history: previousHistory,
          code,
          language,
          cursorLine,
          problemTitle,
          problemPrompt,
        }),
      });

      const coachData = await readJson(coachResponse);
      if (!coachResponse.ok) {
        throw new Error(responseError(coachData, "The coach request failed."));
      }

      const reply =
        typeof coachData.reply === "string" ? coachData.reply.trim() : "";

      if (!reply) {
        throw new Error("The coach returned an empty reply.");
      }

      historyRef.current = [
        ...previousHistory,
        { role: "user", content: question },
        { role: "assistant", content: reply },
      ].slice(-12);

      onTranscript?.({ role: "coach", text: reply });
      setPhase("Preparing the spoken reply…");

      const speechResponse = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: reply }),
      });

      if (!speechResponse.ok) {
        speakWithBrowserFallback(reply);
        setPhase("Reply posted in chat (spoken via browser voice).");
        setStatus("idle");
        return;
      }

      const audioBlob = await speechResponse.blob();
      if (!audioBlob.size) {
        speakWithBrowserFallback(reply);
        setPhase("Reply posted in chat (spoken via browser voice).");
        setStatus("idle");
        return;
      }

      clearPreviousAudio();
      const nextAudioUrl = URL.createObjectURL(audioBlob);
      audioUrlRef.current = nextAudioUrl;
      setAudioUrl(nextAudioUrl);
      setPhase("Playing reply…");
      setStatus("idle");
    } catch (reason) {
      setError(errorMessage(reason));
      setPhase("The voice turn needs attention.");
      setStatus("error");
    }
  }

  async function startRecording() {
    if (status === "connecting" || status === "ending") return;

    setError("");
    clearPreviousAudio();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setStatus("connecting");
    setPhase("Requesting microphone access…");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access is not available in this browser.");
      }

      if (typeof MediaRecorder === "undefined") {
        throw new Error("Audio recording is not supported in this browser.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ];
      const mimeType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type),
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const chunks = chunksRef.current;
        chunksRef.current = [];

        if (streamRef.current === stream) {
          stream.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }

        if (recorderRef.current === recorder) {
          recorderRef.current = null;
        }

        const audioBlob = new Blob(chunks, {
          type: recorder.mimeType || chunks[0]?.type || "audio/webm",
        });

        void submitVoiceTurn(audioBlob);
      };

      recorder.start();
      setPhase("Recording… Press Stop when you’ve finished speaking.");
      setStatus("live");
    } catch (reason) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
      setError(errorMessage(reason));
      setPhase("Could not start recording.");
      setStatus("error");
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;

    setPhase("Sending your recording…");
    setStatus("ending");
    recorder.stop();
  }

  const isBusy = status === "connecting" || status === "ending";

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <button
        type="button"
        disabled={isBusy}
        onClick={() => {
          if (status === "live") {
            stopRecording();
          } else {
            void startRecording();
          }
        }}
        className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
          status === "live"
            ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
            : "bg-[#F1F054] text-slate-950 hover:bg-[#f7f678]"
        }`}
      >
        {status === "live"
          ? "Stop & send"
          : status === "connecting"
            ? "Starting microphone…"
            : status === "ending"
              ? "Working…"
              : status === "error"
                ? "Try another voice turn"
                : "Start voice turn"}
      </button>

      <p className="text-[11px] text-slate-400" role="status" aria-live="polite">
        {phase}
      </p>

      {audioUrl && (
        <audio
          autoPlay
          controls
          src={audioUrl}
          className="w-full max-w-sm"
        >
          Your browser does not support audio playback.
        </audio>
      )}

      {error && (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}