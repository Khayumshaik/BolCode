"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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

const STOP_COMMANDS = new Set([
  "stop",
  "stop talking",
  "wait",
  "hold on",
  "pause",
  "quiet",
  "be quiet",
  "cancel",
  "enough",
  "shut up",
  "okay stop",
  "hey stop",
]);

function normalizeCodingSpeech(raw: string): string {
  return raw
    .replace(/\b(wearable|veriable|variabel|burial)\b/gi, "variable")
    .replace(/\bsee plus plus\b/gi, "C++")
    .replace(/\bsee sharp\b/gi, "C#")
    .replace(/\bpie thon\b/gi, "Python")
    .replace(/\bfor loot\b/gi, "for loop")
    .replace(/\bwhile loot\b/gi, "while loop")
    .replace(/\s+/g, " ")
    .trim();
}

function isStopCommand(text: string): boolean {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .trim();
  return STOP_COMMANDS.has(cleaned);
}

function isSpeakerEcho(heard: string, coachText: string): boolean {
  if (!coachText) return false;
  const h = heard.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  const c = coachText.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  if (h.length < 4) return false;
  return c.includes(h);
}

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
  const [isSpeakingReply, setIsSpeakingReply] = useState(false);
  const [phase, setPhase] = useState(
    "Press Start Always-On STS. Say “stop” or speak anytime to interrupt.",
  );
  const [ccEnabled, setCcEnabled] = useState(true);
  const [userCaption, setUserCaption] = useState("");
  const [coachCaption, setCoachCaption] = useState("");
  const [spokenCharIndex, setSpokenCharIndex] = useState(0);
  const [error, setError] = useState("");

  const isSessionActiveRef = useRef(false);
  const isFetchingCoachRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const currentCoachTextRef = useRef("");

  const recognitionRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const historyRef = useRef<VoiceHistoryTurn[]>([]);

  const latestContextRef = useRef({
    problemTitle,
    problemPrompt,
    language,
    code,
    cursorLine,
    onTranscript,
  });

  useEffect(() => {
    latestContextRef.current = {
      problemTitle,
      problemPrompt,
      language,
      code,
      cursorLine,
      onTranscript,
    };
  }, [problemTitle, problemPrompt, language, code, cursorLine, onTranscript]);

  useEffect(() => {
    onStatusChange?.(status);
  }, [onStatusChange, status]);

  const stopAudioPlayback = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    isSpeakingRef.current = false;
    currentCoachTextRef.current = "";
    setIsSpeakingReply(false);
  }, []);

  const stopRecognitionAndStream = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    const rec = recognitionRef.current;
    if (rec) {
      rec.onresult = null;
      rec.onend = null;
      rec.onerror = null;
      try {
        rec.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  }, []);

  const endStsSession = useCallback(() => {
    isSessionActiveRef.current = false;
    isFetchingCoachRef.current = false;
    stopRecognitionAndStream();
    stopAudioPlayback();
    setStatus("idle");
    setPhase("Always-on STS stopped.");
  }, [stopAudioPlayback, stopRecognitionAndStream]);

  useEffect(() => {
    return () => {
      isSessionActiveRef.current = false;
      stopRecognitionAndStream();
      stopAudioPlayback();
    };
  }, [stopAudioPlayback, stopRecognitionAndStream]);

  const clearCapturedSpeech = useCallback(() => {
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setUserCaption("");
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const speakReplyWithBargeIn = useCallback(
    async (replyText: string) => {
      const cleanSpeechText = replyText
        .replace(/```[\s\S]*?```/g, " Look at the code in chat. ")
        .replace(/[`*#_]/g, "")
        .trim();

      currentCoachTextRef.current = cleanSpeechText;
      setCoachCaption(cleanSpeechText);
      setSpokenCharIndex(0);
      isSpeakingRef.current = true;
      setIsSpeakingReply(true);
      setStatus("live");
      setPhase("DuckTrace speaking… say “stop” or interrupt anytime.");

      const finishSpeaking = () => {
        isSpeakingRef.current = false;
        currentCoachTextRef.current = "";
        setIsSpeakingReply(false);
        setSpokenCharIndex(cleanSpeechText.length);
        if (isSessionActiveRef.current && !isFetchingCoachRef.current) {
          setStatus("live");
          setPhase("Always listening… speak anytime.");
        } else if (!isSessionActiveRef.current) {
          setStatus("idle");
        }
      };

      const speechResponse = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanSpeechText }),
        signal: AbortSignal.timeout(4_000),
      }).catch(() => null);

      if (!isSessionActiveRef.current) return;

      if (speechResponse && speechResponse.ok) {
        const audioBlob = await speechResponse.blob();
        if (audioBlob.size > 0 && isSessionActiveRef.current) {
          stopAudioPlayback();
          currentCoachTextRef.current = cleanSpeechText;
          isSpeakingRef.current = true;
          setIsSpeakingReply(true);

          const url = URL.createObjectURL(audioBlob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          activeAudioRef.current = audio;

          const progressTimer = setInterval(() => {
            if (!audio.duration || Number.isNaN(audio.duration)) return;
            const ratio = Math.min(1, audio.currentTime / audio.duration);
            setSpokenCharIndex(Math.floor(cleanSpeechText.length * ratio));
          }, 120);

          audio.onended = () => {
            clearInterval(progressTimer);
            finishSpeaking();
          };
          audio.onerror = () => {
            clearInterval(progressTimer);
            finishSpeaking();
          };

          try {
            await audio.play();
            return;
          } catch {
            clearInterval(progressTimer);
          }
        }
      }

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
        utterance.rate = 1.03;

        utterance.onboundary = (event) => {
          if (typeof event.charIndex === "number") {
            setSpokenCharIndex(event.charIndex + (event.charLength || 1));
          }
        };
        utterance.onend = finishSpeaking;
        utterance.onerror = finishSpeaking;

        window.speechSynthesis.speak(utterance);
      } else {
        finishSpeaking();
      }
    },
    [stopAudioPlayback],
  );

  const sendSpokenTurn = useCallback(
    async (spokenText: string) => {
      if (isFetchingCoachRef.current || !isSessionActiveRef.current) return;
      isFetchingCoachRef.current = true;
      setStatus("ending");
      setError("");
      setPhase("DuckTrace is thinking…");

      const ctx = latestContextRef.current;
      ctx.onTranscript?.({ role: "user", text: spokenText });

      const previousHistory = historyRef.current.slice(-8);

      try {
        const coachResponse = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: spokenText,
            history: previousHistory,
            code: ctx.code,
            language: ctx.language,
            cursorLine: ctx.cursorLine,
            problemTitle: ctx.problemTitle,
            problemPrompt: ctx.problemPrompt,
          }),
          signal: AbortSignal.timeout(12_000),
        });

        const coachData = await readJson(coachResponse);
        if (!coachResponse.ok) {
          throw new Error(responseError(coachData, "Coach request failed."));
        }

        const reply =
          typeof coachData.reply === "string" ? coachData.reply.trim() : "";
        if (!reply) {
          throw new Error("Coach returned an empty reply.");
        }

        const nextHistory: VoiceHistoryTurn[] = [
          ...previousHistory,
          { role: "user", content: spokenText },
          { role: "assistant", content: reply },
        ];
        historyRef.current = nextHistory.slice(-10);

        ctx.onTranscript?.({ role: "coach", text: reply });
        isFetchingCoachRef.current = false;

        if (isSessionActiveRef.current) {
          await speakReplyWithBargeIn(reply);
        }
      } catch (err) {
        isFetchingCoachRef.current = false;
        setError(err instanceof Error ? err.message : "Coach request failed.");
        if (isSessionActiveRef.current) {
          setStatus("live");
          setPhase("Always listening… speak anytime.");
        } else {
          setStatus("error");
        }
      }
    },
    [speakReplyWithBargeIn],
  );

  const startAlwaysListeningLoop = useCallback(() => {
    const SpeechRecognitionAPI =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognitionAPI) {
      setError("Always-on Speech-to-Speech requires Chrome, Edge, or Safari.");
      setStatus("error");
      isSessionActiveRef.current = false;
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";

    let processedFinalCount = 0;

    recognition.onresult = (event: any) => {
      if (!isSessionActiveRef.current) return;

      let newFinal = "";
      let latestInterim = "";

      for (let i = processedFinalCount; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          newFinal += piece + " ";
          processedFinalCount = i + 1;
        } else {
          latestInterim += piece;
        }
      }

      const rawCombined = `${finalTranscriptRef.current} ${newFinal} ${latestInterim}`;
      const normalized = normalizeCodingSpeech(rawCombined);

      if (!normalized) return;

      // Ignore speaker bleed if it matches what DuckTrace is currently reading aloud
      if (
        isSpeakingRef.current &&
        isSpeakerEcho(normalized, currentCoachTextRef.current)
      ) {
        return;
      }

      // Check for instant voice "stop" command while DuckTrace is speaking
      if (isSpeakingRef.current && isStopCommand(normalized)) {
        stopAudioPlayback();
        clearCapturedSpeech();
        setPhase("Stopped. Always listening…");
        return;
      }

      // User started speaking a real question while DuckTrace was speaking -> barge-in!
      if (isSpeakingRef.current && normalized.length >= 3) {
        stopAudioPlayback();
      }

      if (newFinal.trim()) {
        finalTranscriptRef.current = normalizeCodingSpeech(
          `${finalTranscriptRef.current} ${newFinal}`,
        );
      }
      interimTranscriptRef.current = normalizeCodingSpeech(latestInterim);

      const liveText = normalizeCodingSpeech(
        `${finalTranscriptRef.current} ${interimTranscriptRef.current}`,
      );
      setUserCaption(liveText);

      // Reset silence timer to auto-send 1.2s after user finishes speaking
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        const readyQuestion = normalizeCodingSpeech(
          `${finalTranscriptRef.current} ${interimTranscriptRef.current}`,
        );
        clearCapturedSpeech();

        if (!readyQuestion || isStopCommand(readyQuestion)) return;
        if (!isFetchingCoachRef.current && isSessionActiveRef.current) {
          void sendSpokenTurn(readyQuestion);
        }
      }, 1200);
    };

    recognition.onerror = (event: any) => {
      if (event?.error === "not-allowed") {
        setError("Microphone permission was denied.");
        setStatus("error");
        isSessionActiveRef.current = false;
      }
    };

    recognition.onend = () => {
      // Continuously keep recognition alive as long as the STS session is active
      if (isSessionActiveRef.current && recognitionRef.current === recognition) {
        processedFinalCount = 0;
        try {
          recognition.start();
        } catch {}
      }
    };

    recognitionRef.current = recognition;
    setStatus("live");
    setPhase("Always listening… say “stop” or speak anytime to interrupt.");

    try {
      recognition.start();
    } catch {}
  }, [clearCapturedSpeech, sendSpokenTurn, stopAudioPlayback]);

  async function startStsSession() {
    if (isSessionActiveRef.current) return;

    setError("");
    clearCapturedSpeech();
    setCoachCaption("");
    setStatus("connecting");
    setPhase("Enabling always-on microphone with echo cancellation…");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access is not available in this browser.");
      }

      // Hold a low-overhead echo-cancelled mic stream so browser AEC suppresses speaker bleed
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      isSessionActiveRef.current = true;
      isFetchingCoachRef.current = false;
      startAlwaysListeningLoop();
    } catch (err) {
      isSessionActiveRef.current = false;
      setError(
        err instanceof Error ? err.message : "Could not access microphone.",
      );
      setStatus("error");
      setPhase("Microphone permission required.");
    }
  }

  const isSessionActive =
    status === "live" || status === "ending" || status === "connecting";

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {!isSessionActive ? (
          <button
            type="button"
            onClick={() => void startStsSession()}
            className="rounded-lg bg-[#F1F054] px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-[#f7f678]"
          >
            🎙 Start Always-On STS
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={endStsSession}
              className="rounded-lg bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-400"
            >
              ■ End STS
            </button>

            {isSpeakingReply && (
              <button
                type="button"
                onClick={() => {
                  stopAudioPlayback();
                  setPhase("Stopped. Always listening…");
                }}
                className="rounded-lg border border-amber-400/40 bg-amber-400/15 px-3 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/25"
              >
                Stop Speaking (or say “stop”)
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => setCcEnabled((prev) => !prev)}
          className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${
            ccEnabled
              ? "border-[#F1F054]/50 bg-[#F1F054]/15 text-[#F1F054]"
              : "border-white/10 bg-white/[0.03] text-slate-400"
          }`}
          title="Toggle live closed captions"
        >
          CC {ccEnabled ? "ON" : "OFF"}
        </button>
      </div>

      <p className="text-[11px] text-slate-400" role="status" aria-live="polite">
        {phase}
      </p>

      {/* Live Closed Captions (Subtitles) */}
      {ccEnabled && (userCaption || coachCaption || isSessionActive) && (
        <div className="rounded-lg border border-white/15 bg-black/75 px-3 py-2 text-xs leading-5">
          {(userCaption || isSessionActive) && (
            <div className="text-slate-200">
              <span className="mr-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                You CC
              </span>
              {userCaption ? (
                <span>“{userCaption}”</span>
              ) : (
                <span className="italic text-slate-500">
                  Always listening… ask a question or say “stop” anytime
                </span>
              )}
            </div>
          )}

          {coachCaption && (
            <div
              className={
                userCaption || isSessionActive
                  ? "mt-1.5 border-t border-white/10 pt-1.5"
                  : ""
              }
            >
              <span className="mr-1.5 rounded bg-[#F1F054]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#F1F054]">
                DuckTrace CC
              </span>
              <span className="text-[#F1F054]">
                {coachCaption.slice(0, spokenCharIndex)}
              </span>
              <span className="text-slate-400">
                {coachCaption.slice(spokenCharIndex)}
              </span>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}