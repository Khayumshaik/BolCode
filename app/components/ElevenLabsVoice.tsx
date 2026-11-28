"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";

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

function getErrorMessage(reason: unknown) {
  if (reason instanceof Error) return reason.message;
  if (typeof reason === "string") return reason;

  if (typeof reason === "object" && reason !== null && "message" in reason) {
    const message = (reason as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }

  return "The ElevenLabs voice session could not be started.";
}

function trimContext(value: string, limit: number) {
  if (value.length <= limit) return value;
  return `${value.slice(0, limit)}\n[context truncated]`;
}

function readTranscript(payload: unknown): ElevenLabsTranscript | null {
  if (typeof payload !== "object" || payload === null) return null;

  const record = payload as Record<string, unknown>;
  const rawText = [record.message, record.text, record.content].find(
    (value): value is string => typeof value === "string",
  );
  const text = rawText?.trim();

  if (!text) return null;

  const rawSource = record.source ?? record.role ?? record.speaker;
  const source = typeof rawSource === "string" ? rawSource.toLowerCase() : "";

  if (source === "user") {
    return { role: "user", text };
  }

  if (source === "ai" || source === "assistant" || source === "agent") {
    return { role: "coach", text };
  }

  return null;
}

function ElevenLabsVoiceInner({
  problemTitle,
  problemPrompt,
  language,
  code,
  cursorLine,
  onStatusChange,
  onTranscript,
}: ElevenLabsVoiceProps) {
  const [status, setStatus] = useState<ElevenLabsVoiceStatus>("idle");
  const [error, setError] = useState("");
  const busyRef = useRef(false);

  const callbacksRef = useRef({ onStatusChange, onTranscript });
  callbacksRef.current = { onStatusChange, onTranscript };

  const reportStatus = useCallback((nextStatus: ElevenLabsVoiceStatus) => {
    setStatus(nextStatus);
    callbacksRef.current.onStatusChange?.(nextStatus);
  }, []);

  const handleMessage = useCallback((payload: unknown) => {
    const transcript = readTranscript(payload);
    if (transcript) {
      callbacksRef.current.onTranscript?.(transcript);
    }
  }, []);

  const handleConnect = useCallback(() => {
    busyRef.current = false;
    setError("");
    reportStatus("live");
  }, [reportStatus]);

  const handleDisconnect = useCallback(() => {
    busyRef.current = false;
    reportStatus("idle");
  }, [reportStatus]);

  const handleError = useCallback(
    (reason: unknown) => {
      busyRef.current = false;
      setError(getErrorMessage(reason));
      reportStatus("error");
    },
    [reportStatus],
  );

  const conversation = useConversation({
    onConnect: handleConnect,
    onDisconnect: handleDisconnect,
    onError: handleError,
    onMessage: handleMessage,
  });

  useEffect(() => {
    if (conversation.status === "connected") {
      busyRef.current = false;
      setError("");
      reportStatus("live");
    } else if (conversation.status === "connecting") {
      reportStatus("connecting");
    } else if (conversation.status === "error") {
      busyRef.current = false;
      setError(conversation.message || "The ElevenLabs voice session encountered an error.");
      reportStatus("error");
    } else if (conversation.status === "disconnected") {
      busyRef.current = false;
      setStatus((prev) => {
        if (prev === "error") return "error";
        callbacksRef.current.onStatusChange?.("idle");
        return "idle";
      });
    }
  }, [conversation.status, conversation.message, reportStatus]);

  async function startSession() {
    if (busyRef.current) return;

    busyRef.current = true;
    setError("");
    reportStatus("connecting");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access is not available in this browser.");
      }

      // Request microphone permission from the button click.
      const microphone = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      microphone.getTracks().forEach((track) => track.stop());

      const response = await fetch("/api/coach/signed-url", {
        method: "GET",
        cache: "no-store",
      });

      const data = (await response.json().catch(() => ({}))) as {
        signedUrl?: unknown;
        error?: unknown;
      };

      if (!response.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "ElevenLabs could not create a voice session.",
        );
      }

      if (typeof data.signedUrl !== "string") {
        throw new Error("The server did not return a signed session URL.");
      }

      conversation.startSession({
        signedUrl: data.signedUrl,
        dynamicVariables: {
          ducktrace_problem_title: trimContext(problemTitle, 500),
          ducktrace_problem_prompt: trimContext(problemPrompt, 4000),
          ducktrace_language: language,
          ducktrace_code: trimContext(code, 8000),
          ducktrace_cursor_line: String(cursorLine),
        },
      });
    } catch (reason) {
      busyRef.current = false;
      setError(getErrorMessage(reason));
      reportStatus("error");
    }
  }

  function endSession() {
    if (busyRef.current) return;

    busyRef.current = true;
    setError("");
    reportStatus("ending");

    try {
      conversation.endSession();
    } catch (reason) {
      busyRef.current = false;
      setError(getErrorMessage(reason));
      reportStatus("error");
    }
  }

  const isBusy = status === "connecting" || status === "ending";

  const statusText: Record<ElevenLabsVoiceStatus, string> = {
    idle: "Ready to connect to your ElevenLabs agent.",
    connecting: "Connecting to ElevenLabs…",
    live: "ElevenLabs agent connected. Speak to continue.",
    ending: "Ending the voice session…",
    error: "The voice session needs attention.",
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <button
        type="button"
        disabled={isBusy}
        onClick={() => {
          if (status === "live") {
            endSession();
          } else {
            void startSession();
          }
        }}
        className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
          status === "live"
            ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
            : "bg-[#F1F054] text-slate-950 hover:bg-[#f7f678]"
        }`}
      >
        {status === "live"
          ? "End ElevenLabs session"
          : status === "connecting"
            ? "Connecting…"
            : status === "ending"
              ? "Ending…"
              : status === "error"
                ? "Try voice again"
                : "Start ElevenLabs voice"}
      </button>

      <p className="text-[11px] text-slate-400" role="status" aria-live="polite">
        {statusText[status]}
      </p>

      {error && (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function ElevenLabsVoice(props: ElevenLabsVoiceProps) {
  return (
    <ConversationProvider>
      <ElevenLabsVoiceInner {...props} />
    </ConversationProvider>
  );
}